/**
 * A PCG XSL-RR 128/64 stream with the seed and sample conventions used by
 * WaveLab's NumPy default_rng calls. Only the public UI's one- and two-word
 * seeds and its two sampling distributions are supported. See docs/Browser.md.
 */
import { qTail } from './theory.ts'

const multiplier = 47026247687942121848144207491837523525n
const low128 = (1n << 128n) - 1n

function seedState(seed: number, stream: number) {
  // SeedSequence's four-word pool. All supplied seeds fit a single uint32.
  const fold = (x: number) => x ^ (x >>> 16)
  let hash = 0x43b0d7e5
  function scramble(x: number, factor: number) {
    const word = x ^ hash
    hash = Math.imul(hash, factor)
    return fold(Math.imul(word, hash))
  }
  const pool = [seed, stream, 0, 0].map(x => scramble(x, 0x931e8875))
  for (let src = 0; src < 4; src++) {
    for (let dest = 0; dest < 4; dest++) {
      if (dest === src) continue
      const incoming = scramble(pool[src], 0x931e8875)
      pool[dest] = fold(Math.imul(0xca01f9dd, pool[dest]) - Math.imul(0x4973f715, incoming))
    }
  }
  hash = 0x8b51f9dd
  const words = Array.from({length: 8}, (_,i) => BigInt(scramble(pool[i % 4], 0x58f38ded) >>> 0))
  // Each uint64 is little-endian. The first pair is the high half of a uint128.
  const wide = (i: number) => words[i+2] | words[i+3]<<32n | words[i]<<64n | words[i+1]<<96n
  const add = (wide(4) * 2n + 1n) & low128
  const start = ((add + wide(0)) * multiplier + add) & low128
  return {start, add}
}

// Construct equal-area Gaussian strips from their defining recurrence.
// Widths are in units of a 52-bit uniform integer, heights are unnormalized.
const radius = 3.6541528853610088
const width = new Float64Array(256)
const height = new Float64Array(256)
const inner = new Float64Array(256)
function strips() {
  const peak = Math.exp(-radius*radius/2)
  const area = radius * peak + Math.sqrt(2*Math.PI) * qTail(radius)
  height[0] = 1
  width[0] = area / peak
  width[255] = radius
  height[255] = peak
  for (let i=254; i>0; i--) {
    height[i] = height[i+1] + area / width[i+1]
    width[i] = Math.sqrt(-2*Math.log(height[i]))
  }
  const unit = 2 ** 52
  inner[0] = Math.floor(unit * radius / width[0])
  for (let i=2; i<256; i++) inner[i] = Math.floor(unit * width[i-1] / width[i])
  for (let i=0; i<256; i++) width[i] /= unit
}
strips()

// Base 65536 keeps every multiply-accumulate exact within double precision.
const limbs = (n: bigint) => Array.from({length: 8}, (_,i) => Number((n >> BigInt(16*i)) & 65535n))
const mult = limbs(multiplier)

export class Random {
  private state: number[]
  private add: number[]
  private next = new Array<number>(8).fill(0)
  private hi = 0
  private lo = 0

  constructor(seed: number, stream=0) {
    const {start, add} = seedState(seed, stream)
    this.state = limbs(start)
    this.add = limbs(add)
  }

  private step() {
    const x = this.state, y = this.next
    let carry = 0
    for (let i=0; i<8; i++) {
      let s = carry + this.add[i]
      for (let j=0; j<=i; j++) s += x[j] * mult[i-j]
      y[i] = s & 65535
      carry = Math.floor(s / 65536)
    }
    this.state = y
    this.next = x
    let low = (y[0]^y[4]) | (y[1]^y[5]) << 16
    let high = (y[2]^y[6]) | (y[3]^y[7]) << 16
    const rot = y[7] >>> 10
    if (rot >= 32) {
      const swap = low
      low = high
      high = swap
    }
    const b = rot & 31
    this.hi = (b ? (high >>> b) | (low << (32-b)) : high) >>> 0
    this.lo = (b ? (low >>> b) | (high << (32-b)) : low) >>> 0
  }

  // The links draw one contiguous uint8 bit array before any floating samples.
  // A single byte contributes its high bit with the interval [0,2).
  bits(n: number) {
    const data = new Uint8Array(n)
    for (let j=0; j<n; j+=8) {
      this.step()
      for (let k=0; k<4; k++) {
        data[j+k] = this.lo >>> (8*k+7) & 1
        data[j+4+k] = this.hi >>> (8*k+7) & 1
      }
    }
    return data
  }

  private uniform() {
    this.step()
    return (this.hi * 2097152 + (this.lo >>> 11)) / 9007199254740992
  }

  normal() {
    while (true) {
      this.step()
      const i = this.lo & 255
      const z = (this.hi & 0x1fffffff) * 8388608 + (this.lo >>> 9)
      const x = (this.lo & 256 ? -z : z) * width[i]
      if (z < inner[i]) return x
      if (i === 0) {
        // Tail proposal from a shifted exponential, with a fresh accept test.
        let t: number
        do { t = -Math.log1p(-this.uniform()) / radius }
        while (-2*Math.log1p(-this.uniform()) <= t*t)
        return (z & 256 ? -1 : 1) * (radius + t)
      }
      const y = height[i] + this.uniform() * (height[i-1]-height[i])
      if (y < Math.exp(-x*x/2)) return x
    }
  }

  normals(n: number, sd=1) {
    const a = new Float64Array(n)
    for (let i=0; i<n; i++) a[i] = this.normal() * sd
    return a
  }

  complex(n: number, power=1) {
    const sd = Math.sqrt(power/2)
    return {re:this.normals(n, sd), im:this.normals(n, sd)}
  }
}
