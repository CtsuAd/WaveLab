// Standard normal survival probability for nonnegative arguments. Use the
// convergent integral series near zero and the incomplete-gamma continued
// fraction in the tail to avoid cancellation when BER is small.
export function qTail(z: number) {
  if (z === 0) return .5
  if (z > 38) return 0
  const x = z*z/2, factor = Math.sqrt(x/Math.PI) * Math.exp(-x) / 2
  if (x < 1.5) {
    let term = 2, sum = 2
    for (let j=1; j<=60; j++) {
      term *= x/(j+.5)
      sum += term
      if (term < 1e-16*sum) break
    }
    return .5 - factor*sum
  }
  let b = x+.5, p = 1e100, q = 1/b, h = q
  for (let j=1; j<=100; j++) {
    b += 2
    const a = -j*(j-.5)
    q = 1/(a*q+b)
    p = b+a/p
    h *= p*q
    if (Math.abs(p*q-1) < 4e-16) break
  }
  return factor*h
}

export const orders = [1, 2, 4, 6]
export const population = Uint8Array.from({length:64}, (_,i) => i.toString(2).replaceAll('0','').length)

function makeAlphabet(k: number) {
  const side = k === 1 ? 2 : 1 << (k/2)
  const scale = k === 1 ? 1 : Math.sqrt(2*((1<<k)-1)/3)
  const gray = (level: number) => level ^ (level>>>1)
  const levels = new Float64Array(side)
  const weights = new Float64Array(side-1)
  // Sum the change in bit cost at each crossed positive boundary.
  for (let i=0; i<side; i++) {
    levels[gray(i)] = (2*i-side+1)/scale
    for (let j=i+1; j<side; j++) {
      const change = population[gray(i)^gray(j)] - population[gray(i)^gray(j-1)]
      weights[j-i-1] += 2*change/(side*Math.log2(side))
    }
  }
  const points = Array.from({length:1<<k}, (_,i) =>
    k===1 ? [levels[i],0] : [levels[Math.floor(i/side)],levels[i%side]])
  const axis = (v: number) => gray(Math.min(side-1, Math.max(0, Math.floor((v*scale+side)/2))))
  function decide(re: number, im: number) {
    return k===1 ? axis(re) : axis(re)*side + axis(im)
  }
  function risk(es: number) {
    const u = Math.sqrt(2*es) / scale
    let ber = 0
    for (let j=0; j<weights.length; j++) {
      if (weights[j]) ber += weights[j] * qTail(u*(2*j+1))
    }
    return ber
  }
  function threshold(target: number) {
    let left = -20, right = 40
    for (let j=0; j<54; j++) {
      const mid = (left+right)/2
      if (risk(10 ** (mid/10)) <= target) right = mid
      else left = mid
    }
    return right
  }
  return {points, decide, risk, threshold}
}
export const alphabets = new Map(orders.map(k => [k, makeAlphabet(k)]))

export function pack(bits: Uint8Array, k: number, stride=k) {
  const words = new Uint8Array(bits.length / stride)
  for (let i=0; i<words.length; i++) {
    let code = 0
    for (let b=0; b<k; b++) code = 2*code + bits[stride*i+b]
    words[i] = code
  }
  return words
}
