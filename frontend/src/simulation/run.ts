import type {Params} from '../model'
import {adaptive} from './adaptive.ts'
import {link} from './links.ts'

export function simulate(params: Params) {
  const start = performance.now()
  const {lab,n,seed,fft,cp,k,channel,db,sigma,delay,k_db,target} = params
  const range = (v: number, a: number, b: number) => Number.isFinite(v) && v>=a && v<=b
  const size = lab==='signal' ? 200000 : lab==='ofdm' ? 2000 : 5000
  const channels = {signal:['AWGN','Rician','Rayleigh'],ofdm:['Multipath','AWGN'],adaptive:['Rayleigh']}
  if (!channels[lab]?.includes(channel) || !Number.isInteger(n) || !range(n,32,size) ||
      !Number.isInteger(seed) || !range(seed,0,2147483647) || !range(db,-5,35) ||
      ![1,2,4,6].includes(k) || ![32,64,128,256].includes(fft) ||
      !Number.isInteger(cp) || !range(cp,0,fft) || !range(k_db,-10,30) ||
      !Number.isInteger(delay) || !range(delay,0,16) || !range(sigma,0,6) ||
      ![.01,.001].includes(target)) {
    throw new RangeError('Invalid simulation parameters')
  }
  const data = lab==='adaptive' ? adaptive(params) : link(params)
  return {...data, params, elapsed:Math.round((performance.now()-start)*10)/10}
}
