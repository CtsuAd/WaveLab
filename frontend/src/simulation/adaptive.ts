import type {Params} from '../model'
import {Random} from './random.ts'
import {alphabets,orders,pack,population} from './theory.ts'
import {power} from './spectral.ts'

const rho = .94, width = 64, trainPairs = 100000
const modes = [0,...orders]
const alphabet = orders.map(k => alphabets.get(k)!)
const policies = ['BPSK','QPSK','16-QAM','64-QAM','Grid','Exact','Histogram']
const bin = (db: number) => Math.min(90,Math.max(0,Math.floor(db)+35))

function observations(c: Params) {
  // Sixteen historical slots let a delayed transmitter start without using future data.
  const prefix = 16, n = c.n+prefix
  const rng = new Random(c.seed,1)
  const h = rng.complex(n), shock = Math.sqrt(1-rho*rho)
  const actual = new Float64Array(n), measured = rng.normals(n,c.sigma)
  for (let i=0; i<n; i++) {
    if (i>0) {
      h.re[i] = shock*h.re[i]+rho*h.re[i-1]
      h.im[i] = shock*h.im[i]+rho*h.im[i-1]
    }
    actual[i] = c.db+10*Math.log10(power(h,i))
    measured[i] += actual[i]
  }
  return {re:h.re.subarray(prefix),im:h.im.subarray(prefix),
          actual:actual.subarray(prefix), observed:measured.subarray(prefix-c.delay,n-c.delay)}
}

function fit(c: Params) {
  // Independent synthetic training pairs, with exactly the train/test streams
  // used by wavelab/adaptive.py. No test bits or actions enter this function.
  const rng = new Random(81439,2)
  const previous = rng.complex(trainPairs), noise = rng.complex(trainPairs)
  const a = rho**c.delay, b = Math.sqrt(1-a*a), mean = 10**(c.db/10)
  const sums = Array.from({length:91}, () => new Float64Array(4))
  const counts = new Uint32Array(91)
  for (let i=0; i<trainPairs; i++) {
    const past = c.db + 10*Math.log10(power(previous,i))
    const j = bin(past + c.sigma*rng.normal())
    const r = a*previous.re[i] + b*noise.re[i], q = a*previous.im[i] + b*noise.im[i]
    const snr = mean*(r*r+q*q)
    counts[j]++
    for (let m=0; m<4; m++) sums[j][m] += alphabet[m].risk(snr)
  }
  return sums.map((row,j) => {
    let best = 0
    if (counts[j] >= 60) {
      for (let i=0; i<4; i++) if (row[i]/counts[j] <= c.target) best = i+1
    }
    return best
  })
}

const choose = (db: number, levels: number[]) => levels.reduce((m,t) => m + Number(t<=db),0)

export function adaptive(c: Params) {
  const {n,target} = c
  const trace = observations(c)
  const thresholds = alphabet.map(a=>a.threshold(target))
  const grid = thresholds.map(t=>3*Math.ceil(t/3))
  const table = fit(c)
  // Decisions depend only on the observation. Current truth is used below for scoring.
  const actions = policies.map((_,m) => Int8Array.from(trace.observed, db => {
    if (m<4) return m+1
    if (m===4) return choose(db,grid)
    if (m===5) return choose(db,thresholds)
    return table[bin(db)]
  }))

  const rng = new Random(c.seed,3)
  const bits = rng.bits(n*width*6)
  const residual = rng.complex(n*width,10**(-c.db/10))
  for (let i=0; i<n; i++) {
    const denom = power(trace,i), r = trace.re[i]/denom, q = trace.im[i]/denom
    for (let j=i*width; j<(i+1)*width; j++) {
      const x = residual.re[j], y = residual.im[j]
      residual.re[j] = x*r+y*q
      residual.im[j] = y*r-x*q
    }
  }
  const losses = modes.map(()=>new Uint16Array(n))
  const fail = modes.map(()=>new Uint8Array(n))
  for (let m=1; m<=4; m++) {
    const {decide,points,risk} = alphabet[m-1]
    const words = pack(bits,modes[m],6)
    for (let slot=0; slot<n; slot++) {
      fail[m][slot] = Number(risk(10**(trace.actual[slot]/10))>target)
      for (let j=slot*width; j<(slot+1)*width; j++) {
        const symbol = points[words[j]]
        const guess = decide(symbol[0]+residual.re[j],symbol[1]+residual.im[j])
        losses[m][slot] += population[words[j]^guess]
      }
    }
  }
  const rows = policies.map((policy,j) => {
    let errors=0, bits=0, used=0, violations=0, compliant=0, switches=0
    for (let i=0; i<n; i++) {
      const m = actions[j][i]
      if (i>0 && m!==actions[j][i-1]) switches++
      if (!m) continue
      errors += losses[m][i]
      bits += modes[m]*width
      used++
      if (fail[m][i]) violations++
      else compliant+=modes[m]
    }
    return {policy,errors,bits,ber:bits?errors/bits:null,efficiency:bits/(n*width),
            effective:(bits-errors)/(n*width),outage:1-used/n,violation:used?violations/used:null,
            compliant:compliant/n,switches:switches/(n-1)}
  })
  const choices = (j: number) => Array.from(actions[j], m=>modes[m])
  return {metrics:rows[5],policies:rows,thresholds,
    trace:{actual:Array.from(trace.actual), observed:Array.from(trace.observed),
           Grid:choices(4),Exact:choices(5),Histogram:choices(6)}}
}
