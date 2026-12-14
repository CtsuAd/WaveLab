import type {Params} from '../model'
import {Random} from './random.ts'
import {alphabets,pack,population} from './theory.ts'
import {fft, meanPower, power, samples, waveform, zeros, type IQ} from './spectral.ts'

function source(rng: Random, n: number, k: number) {
  const bits = rng.bits(n*k)
  const labels = pack(bits,k)
  const tx = zeros(n)
  const {points} = alphabets.get(k)!
  for (let i=0; i<n; i++) {
    const point = points[labels[i]]
    tx.re[i] = point[0]
    tx.im[i] = point[1]
  }
  return {tx, bits, labels}
}

// Perfect receive CSI. The AWGN limit has h=1 so both views can share storage.
function equalize(rx: IQ, h: IQ, carriers?: number[]) {
  const z = zeros(rx.re.length)
  for (let i=0; i<rx.re.length; i++) {
    const j = carriers ? carriers[i % carriers.length] : i
    const gain = power(h,j)
    z.re[i] = (rx.re[i]*h.re[j]+rx.im[i]*h.im[j])/gain
    z.im[i] = (rx.im[i]*h.re[j]-rx.re[i]*h.im[j])/gain
  }
  return z
}

function flat(c: Params, es: number, seed: number) {
  const rng = new Random(seed)
  const data = source(rng,c.n,c.k)
  const scatter = c.channel!=='AWGN'
  const h = scatter ? rng.complex(c.n) : zeros(c.n)
  const raw = rng.complex(c.n,1/es)
  const K = c.channel==='Rician' ? 10**(c.k_db/10) : 0
  const specular = Math.sqrt(K), norm = Math.sqrt(1+K)
  for (let i=0; i<c.n; i++) {
    h.re[i] = scatter ? (h.re[i]+specular)/norm : 1
    h.im[i] /= norm
    const x = data.tx.re[i], y = data.tx.im[i]
    raw.re[i] += x*h.re[i]-y*h.im[i]
    raw.im[i] += x*h.im[i]+y*h.re[i]
  }
  return {...data,h,raw,eq:scatter?equalize(raw,h):raw,
          wave:data.tx,received:raw,rate:c.k,active:undefined,papr:undefined}
}

function ofdm(c: Params) {
  const {k,fft:n,cp,db} = c
  const edge = 13*n/32, width = n+cp
  const active = Array.from({length:2*edge}, (_,i) => i<edge ? i-edge : i-edge+1)
  const bins = active.map(i => (i+n)%n)
  const rng = new Random(c.seed)
  const data = source(rng,c.n*active.length,k)
  const wave = zeros(c.n*width)
  const buf = zeros(n), papr:number[] = []
  for (let b=0; b<c.n; b++) {
    buf.re.fill(0)
    buf.im.fill(0)
    for (let j=0; j<bins.length; j++) {
      const i = b*bins.length+j
      buf.re[bins[j]] = data.tx.re[i]
      buf.im[bins[j]] = data.tx.im[i]
    }
    fft(buf,true,true)
    let peak = 0
    for (let i=0; i<n; i++) peak = Math.max(peak,power(buf,i))
    papr.push(10*Math.log10(peak/meanPower(buf)))
    for (let j=0; j<width; j++) {
      const src = (n+j-cp)%n
      wave.re[b*width+j] = buf.re[src]
      wave.im[b*width+j] = buf.im[src]
    }
  }

  const delays = c.channel==='Multipath' ? [0,3,7,12] : [0]
  const phases = [0,.7,-1.1,2.1]
  const norm = Math.sqrt(delays.reduce((sum,_,j)=>sum+10**(-3*j/10),0))
  const h = zeros(n)
  const received = rng.complex(wave.re.length,10**(-db/10))
  // The previous block is part of the convolution history even when CP is zero.
  for (let t=0; t<delays.length; t++) {
    const lag = delays[t], amp = 10**(-3*t/20)/norm
    const u = h.re[lag] = amp*Math.cos(phases[t])
    const v = h.im[lag] = amp*Math.sin(phases[t])
    for (let i=lag; i<wave.re.length; i++) {
      const x = wave.re[i-lag], y = wave.im[i-lag]
      received.re[i] += u*x-v*y
      received.im[i] += u*y+v*x
    }
  }
  fft(h)
  const raw = zeros(data.labels.length)
  for (let b=0; b<c.n; b++) {
    const start = b*width+cp
    buf.re.set(received.re.subarray(start,start+n))
    buf.im.set(received.im.subarray(start,start+n))
    fft(buf,false,true)
    for (let i=0; i<bins.length; i++) {
      raw.re[b*bins.length+i] = buf.re[bins[i]]
      raw.im[b*bins.length+i] = buf.im[bins[i]]
    }
  }
  return {...data,h,wave,received,raw,eq:equalize(raw,h,bins),
          active,papr,rate:k*active.length/width}
}

function histogram(error: Float64Array) {
  let low = Infinity, high = 0
  for (const v of error) { low = Math.min(low,v); high = Math.max(high,v) }
  if (low===high) { low-=.5; high+=.5 }
  const span = (high-low)/32
  const bins = Array.from({length:32}, (_,i) => [low+(i+.5)*span,0])
  for (const v of error) bins[Math.min(31,Math.floor((v-low)/span))][1]++
  return bins
}

function sweep(c: Params) {
  const {decide, risk} = alphabets.get(c.k)!
  return Array.from({length:11}, (_,i) => {
    const eb = 2*i-2, es = c.k*10**(eb/10)
    const {labels,eq} = flat(c,es,c.seed+i+1)
    let errors = 0
    for (let j=0; j<c.n; j++) errors += population[labels[j]^decide(eq.re[j],eq.im[j])]
    return [eb,errors/(c.n*c.k),c.channel==='AWGN'?risk(es):null,
            errors===0?-Math.expm1(Math.log(.05)/c.n):null]
  })
}

export function link(c: Params) {
  const multi = c.lab==='ofdm'
  const model = multi ? ofdm(c) : flat(c,10**(c.db/10),c.seed)
  const {tx,bits,labels,eq,raw,h,rate,wave,received,active,papr} = model
  const {decide,points} = alphabets.get(c.k)!
  let errors = 0, symbolErrors = 0, energy = 0, residue = 0
  const deviations = new Float64Array(labels.length), decoded:number[] = []
  for (let i=0; i<labels.length; i++) {
    const word = decide(eq.re[i],eq.im[i])
    if (word!==labels[i]) symbolErrors++
    errors += population[word^labels[i]]
    energy += power(tx,i)
    const r = (eq.re[i]-tx.re[i])**2+(eq.im[i]-tx.im[i])**2
    deviations[i] = Math.sqrt(r)
    residue += r
    for (let j=c.k-1; j>=0 && decoded.length<64; j--) decoded.push((word>>>j)&1)
  }
  const ber = errors / bits.length
  const metrics = {
    errors, symbol_errors:symbolErrors, bits:bits.length, ber, ser:symbolErrors/labels.length,
    evm:100*Math.sqrt(residue/energy), efficiency:rate, effective:rate*(1-ber),
    tx_power:meanPower(wave), rx_power:meanPower(received),
    eb_db:c.db-10*Math.log10(c.k/(multi?1+c.cp/c.fft:1)),
    snr_db:c.db+10*Math.log10(active ? active.length/c.fft : 1),
    ...(papr ? {papr:papr.reduce((a,b)=>a+b,0)/papr.length} : {})
  }
  const gain = Array.from({length:Math.min(h.re.length,256)}, (_,j) =>
    10*Math.log10(Math.max(1e-20,power(h, multi ? j^(c.fft>>1) : j))))
  return {metrics, ideal:points, cloud:samples(eq,3500), raw:samples(raw,3500),
    sent:Array.from(bits.subarray(0,64)), decoded, errors:Array.from(deviations.subarray(0,256)),
    ...waveform(wave,received,multi), gain,
    ...(multi ? {papr,active} : {histogram:histogram(deviations), sweep:sweep(c)})}
}
