import {createContext,useContext} from 'react'
export const Chinese = createContext(false)
export const useText = () => {
  const zh=useContext(Chinese)
  return (en:string,cn:string)=>zh?cn:en
}
export const modes:Record<number,string>={1:'BPSK',2:'QPSK',4:'16-QAM',6:'64-QAM'}
export type Lab='signal'|'ofdm'|'adaptive'
export type Page=Lab|'studies'|'theory'
export const defaults=(lab:Lab)=>({
  lab,k:4,db:18,channel:lab==='ofdm'?'Multipath':lab==='adaptive'?'Rayleigh':'AWGN',
  n:lab==='ofdm'?400:lab==='adaptive'?1600:32000,seed:42,k_db:6,fft:64,cp:16,target:.001,sigma:0,delay:0
})
export type Params=ReturnType<typeof defaults>
export type Measures={ber:number|null,ser:number,evm:number,efficiency:number,effective:number,
  errors:number,bits:number,symbol_errors:number,snr_db:number,eb_db:number,tx_power:number,rx_power:number,
  papr:number,policy:string,violation:number|null,outage:number,switches:number,compliant:number}
export type Run={params:Params,metrics:Measures,elapsed:number,cloud:number[][],raw:number[][],ideal:number[][],
  wave:number[][],received:number[][],spectrum:number[][],fs:number,gain:number[],errors:number[],sweep:number[][],
  histogram:number[][],sent:number[],decoded:number[],active:number[],papr:number[],policies:Measures[],trace:Record<string,number[]>,thresholds:number[]}
export const rate=(v:number|null)=>v===null?'—':v===0?'0':v<.01?v.toExponential(2):v.toFixed(4)
export const pct=(v:number|null)=>v===null?'—':(100*v).toFixed(2)+'%'
export function download(result:Run) {
  const rows:(string|number|null)[][]=[]
  const meta={...result.params,elapsed_ms:result.elapsed,...result.metrics}
  rows.push(['parameter_or_metric','value'],...Object.entries(meta),[])
  if(result.policies){
    rows.push(Object.keys(result.policies[0]),...result.policies.map(r=>Object.values(r)),[],
      Object.keys(result.trace),...result.trace.actual.map((_,i)=>Object.values(result.trace).map(v=>v[i])))
  }else{
    rows.push(['I_raw','Q_raw','I_equalized','Q_equalized'],...result.raw.map((v,i)=>[...v,...result.cloud[i]]),[],
      ['time_us','I_tx','Q_tx','I_rx','Q_rx'],...result.wave.map((v,i)=>[i/result.fs,...v,...result.received[i]]),[],
      ['MHz','tx_dB_per_Hz','rx_dB_per_Hz'],...result.spectrum,[],['tx_bit','rx_bit'],
      ...result.sent.map((v,i)=>[v,result.decoded[i]]),[],['gain_dB'],...result.gain.map(v=>[v]),
      [],['error_magnitude'],...result.errors.map(v=>[v]))
    if(result.sweep)rows.push([],['bin_center','error_count'],...result.histogram,[],['EbN0_dB','BER','theory','upper95'],...result.sweep)
    if(result.papr)rows.push([],['PAPR_dB'],...result.papr.map(v=>[v]))
  }
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([rows.map(r=>r.join(',')).join('\r\n')],{type:'text/csv'}))
  a.download='WaveLab-'+result.params.lab+'-'+result.params.seed+'.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
