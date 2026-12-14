// Separate real and imaginary arrays keep FFT work buffers small and reusable.
export type IQ = {re: Float64Array, im: Float64Array}
export const zeros = (n: number): IQ => ({re:new Float64Array(n), im:new Float64Array(n)})
export const power = (v: IQ, i: number) => v.re[i]*v.re[i] + v.im[i]*v.im[i]
export function meanPower(v: IQ) {
  let sum = 0
  for (let i=0; i<v.re.length; i++) sum += power(v,i)
  return sum / v.re.length
}
export function samples(v: IQ, limit: number) {
  return Array.from({length:Math.min(limit,v.re.length)}, (_,i) => [v.re[i],v.im[i]])
}

const rotations = new Map<number, IQ>()
function phases(n: number) {
  const cached = rotations.get(n)
  if (cached) return cached
  const w = zeros(n/2)
  for (let k=0; k<n/2; k++) {
    w.re[k] = Math.cos(2*Math.PI*k/n)
    w.im[k] = Math.sin(2*Math.PI*k/n)
  }
  rotations.set(n,w)
  return w
}

// In-place radix-2 transform. Welch and the channel use unscaled forward
// transforms. The OFDM modulator and demodulator both use unitary transforms.
export function fft(v: IQ, inverse=false, unitary=false) {
  const {re, im} = v, n = re.length
  const w = phases(n)
  for (let i=1,j=0; i<n; i++) {
    let mask = n >> 1
    while (j & mask) { j ^= mask; mask >>= 1 }
    j ^= mask
    if (j>i) {
      const r = re[i], q = im[i]
      re[i] = re[j]
      im[i] = im[j]
      re[j] = r
      im[j] = q
    }
  }
  for (let size=2; size<=n; size*=2) {
    const half = size/2, step = n/size
    for (let base=0; base<n; base+=size) {
      for (let k=0; k<half; k++) {
        const a = base+k, b = a+half
        const c = w.re[k*step], s = inverse ? w.im[k*step] : -w.im[k*step]
        const r = c*re[b]-s*im[b], q = s*re[b]+c*im[b]
        re[b] = re[a]-r
        im[b] = im[a]-q
        re[a] += r
        im[a] += q
      }
    }
  }
  if (unitary || inverse) {
    const scale = unitary ? 1/Math.sqrt(n) : 1/n
    for (let i=0; i<n; i++) { re[i] *= scale; im[i] *= scale }
  }
}

function pulseShape(v: IQ) {
  // Display interpolation only. Symbol-domain detection uses the input samples.
  const y = zeros(v.re.length*8)
  for (let j=-40; j<=40; j++) {
    const t = j/8
    const c = !j ? 1 : Math.sin(Math.PI*t)/(Math.PI*t)*Math.cos(Math.PI*.35*t)/(1-(.7*t)**2)
    for (let i=Math.max(0,Math.ceil(-j/8)); i<Math.min(v.re.length,Math.ceil(v.re.length-j/8)); i++) {
      y.re[8*i+j] += c*v.re[i]
      y.im[8*i+j] += c*v.im[i]
    }
  }
  return y
}

function welch(v: IQ, hz: number) {
  const length = Math.min(1024,v.re.length)
  const window = Float64Array.from({length}, (_,j) => .5 - .5*Math.cos(2*Math.PI*j/length))
  const norm = window.reduce((s,x) => s + x*x, 0) * hz
  const psd = new Float64Array(1024)
  const segment = zeros(1024)
  let count = 0
  for (let start=0; start+length<=v.re.length; start+=Math.ceil(length/2)) {
    for (let i=0; i<length; i++) {
      segment.re[i] = v.re[start+i]*window[i]
      segment.im[i] = v.im[start+i]*window[i]
    }
    fft(segment)
    for (let i=0; i<1024; i++) psd[i^512] += power(segment,i)
    count++
  }
  return psd.map(p => 10*Math.log10(Math.max(p/(count*norm),1e-18)))
}

export function waveform(tx: IQ, rx: IQ, multi: boolean) {
  const fs = multi ? 1 : 8
  function preview(input: IQ) {
    const v = multi ? input : pulseShape(input)
    return {wave:samples(v,256), psd:welch(v,fs*1e6)}
  }
  const a = preview(tx), b = preview(rx)
  const spectrum = Array.from(a.psd, (v,i) => [(i-512)*fs/1024,v,b.psd[i]])
  return {fs, wave:a.wave, received:b.wave, spectrum}
}
