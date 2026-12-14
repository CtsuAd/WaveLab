import {useState} from 'react'
import {Clock3,ArrowRight,Activity,ChartNoAxesColumn,RadioTower,Crosshair,Binary,ChevronRight} from 'lucide-react'
import {Chart,line,aqua,orange,blue,purple,xy} from './Chart'
import {Run,rate,pct,useText,modes} from './model'

export function Metrics({r}:{r:Run}) {
  const m=r.metrics,t=useText(),auto=!!r.policies
  const list=[
    [Binary,t('Bit error rate','比特误码率'),rate(m.ber), ''],
    [Crosshair,auto?t('Violation','违反率'):t('Symbol error rate','符号错误率'),auto?pct(m.violation):rate(m.ser),''],
    [Activity,auto?t('Outage','中断率'):'RMS EVM',auto?pct(m.outage):m.evm.toFixed(2),auto?'':'%'],
    [ChartNoAxesColumn,t('Spectral efficiency','频谱效率'),m.efficiency.toFixed(2),'bit/s/Hz'],
    [RadioTower,t('Est. throughput','估算吞吐量'),m.effective.toFixed(3),'Mb/s']
  ] as const
  return <div className="panel metrics">{list.map(([Icon,name,v,u])=>
    <div key={name}><label><Icon/>{name}</label><strong>{v}</strong> <em>{u}</em></div>)}</div>
}

function Switch({labels,active,set}:{labels:string[],active:boolean,set:(v:boolean)=>void}){
  return <div className="toggle">{labels.map((s,i)=><button key={s} className={active===!!i?'on':''} onClick={()=>set(!!i)}>{s}</button>)}</div>
}
function Bits({r}:{r:Run}){
  const t=useText()
  return <section className="panel bits"><div className="panel-head"><h3>{t('Bit comparison','收发比特对照')}</h3>
    <span className="faded">{r.metrics.errors.toLocaleString()} / {r.metrics.bits.toLocaleString()} {t('bit errors','错误比特')}</span></div>
    {[r.sent,r.decoded].map((a,i)=><div className="stream" key={i}><b>{i?'RX':'TX'}</b>{a.map((n,j)=><code key={j} className={i&&n!==r.sent[j]?'wrong':''}>{n}</code>)}</div>)}</section>
}
export function Signals({r}:{r:Run}){
  const [rx,setRx]=useState(false),[raw,setRaw]=useState(false)
  const t=useText(),p=r.params,m=r.metrics,ofdm=!!r.papr
  const wave=rx?r.received:r.wave
  const scatter=(name:string,data:number[][],ideal=false)=>({type:'scatter',name,data,symbolSize:ideal?12:3.8,
    symbol:ideal?'path://M-5,-3 L-3,-5 L0,-2 L3,-5 L5,-3 L2,0 L5,3 L3,5 L0,2 L-3,5 L-5,3 L-2,0Z':'circle',
    itemStyle:{color:ideal?orange:aqua,opacity:ideal?1:.55},emphasis:{scale:2}})
  const [full,setFull]=useState(false)
  const extent=Math.max(...(raw?r.raw:r.cloud).flat().map(Math.abs))
  const lim=full?Math.max(1.5,Math.ceil(extent*2)/2):raw||p.channel!=='AWGN'||p.db<10?Math.min(3,Math.max(2,Math.ceil(extent*2)/2)):1.5
  const bounds={min:-lim,max:lim,splitNumber:6,axisLine:{show:true,onZero:true,lineStyle:{color:'#52637b',type:'dashed'}}}
  const axis={min:0,max:ofdm?96:24,name:t('Time (µs)','时间 (µs)')}
  const sub=ofdm?t('1 MS/s · CP included','1 MS/s · 包含前缀'):t('8 MS/s · Raised cosine, roll-off 0.35','8 MS/s · 升余弦，滚降系数 0.35')
  const papr=r.papr?.slice().sort((a,b)=>a-b)
  return <>
    <div className="main-plots">
      <Chart cls="constellation" title={t('Constellation','星座图')} scatter x={{...bounds,name:t('In-phase (I)','同相 (I)')}} y={{...bounds,name:t('Quadrature (Q)','正交 (Q)')}}
        series={[scatter(t('Received','接收'),raw?r.raw:r.cloud),scatter(t('Ideal','理想'),r.ideal,true)]}
        note={<><span>{r.cloud.length.toLocaleString()} {t('samples','采样点')} · {t('range','范围')} ±{lim}</span>{(full||extent>lim)&&<button style={{color:aqua}} onClick={()=>setFull(!full)}>{full?t('Focus','聚焦'):t('Fit all','显示全部')}</button>}<span>{raw?t('Before EQ','均衡前'):t('Perfect CSI · ZF','完美 CSI · 迫零')}</span></>}>
        {p.channel!=='AWGN'&&<Switch labels={[t('EQ','均衡'),t('Raw','原始')]} active={raw} set={setRaw}/>}</Chart>
      <Chart title={t('Time domain','时域波形')} x={axis} y={{name:t('Amplitude','幅度'),splitNumber:4}}
        series={['I','Q'].map((v,j)=>line(v,wave.map((z,i)=>[i/r.fs,z[j]]),j?purple:aqua))}>
        <Switch labels={['TX','RX']} active={rx} set={setRx}/></Chart>
      <Chart title={t('Power spectral density','功率谱密度')} x={{name:t('Frequency (MHz)','频率 (MHz)'),min:ofdm?-.5:-1.5,max:ofdm?.5:1.5}}
        y={{name:'dB/Hz',splitNumber:4,scale:true}} series={['TX','RX'].map((s,j)=>line(s,r.spectrum.map(z=>[z[0],z[j+1]]),j?purple:aqua))}/>
    </div>
    <div className="assumptions"><Activity/>{sub}<span>·</span>{t('Welch PSD','Welch 功率谱')}<span>·</span>
      {t('Uncoded estimate at 1 MHz','1 MHz 未编码估计')}<span>·</span>{t('Bit SNR','比特信噪比')} {m.eb_db.toFixed(2)} dB</div>
    <Bits r={r}/>
    <div className="pair">
      {ofdm?<Chart title={t('PAPR distribution','峰均比分布')} legend={false} x={{name:'PAPR (dB)',scale:true}} y={{name:'CCDF',min:0,max:1}}
        series={[line('CCDF',papr.map((v,i)=>[v,1-(i+1)/papr.length]))]}
        note={t('Mean','平均值')+' '+m.papr.toFixed(2)+' dB · '+t('1× samples, CP excluded','1 倍采样，不含前缀')}/>:
      <Chart title={t('BER sweep','误码率扫描')} x={{name:t('Bit SNR (dB)','比特信噪比 (dB)')}} y={{type:'log',name:'BER',min:1e-7,max:1,axisLabel:{color:'#93a7bd',fontSize:10,formatter:(x:number)=>x.toExponential(0)}}}
        series={[line(t('Measured','实测'),r.sweep.map(z=>[z[0],z[1]||null]),aqua,{showSymbol:true}),
          ...(p.channel==='AWGN'?[line(t('Exact','理论'),r.sweep.map(z=>[z[0],z[2]]),orange,{lineStyle:{type:'dashed'}})]:[]),
          {type:'scatter',name:t('95% upper','95% 上界'),symbol:'triangle',symbolRotate:180,color:purple,data:r.sweep.filter(z=>z[3]).map(z=>[z[0],z[3]])}]}
        note={t('Zero errors shown as a one-sided symbol bound.','零错误点显示单侧符号错误率上界。')}/>}
      <Chart title={ofdm?t('Frequency response','信道频响'):t('Channel gain','信道增益')} legend={false}
        x={{name:ofdm?t('Carrier index','子载波索引'):t('Symbol index','符号索引')}} y={{name:t('Gain (dB)','增益 (dB)')}}
        series={[line('Gain',xy(r.gain,ofdm?-p.fft/2:0),blue)]}
        note={t('Mean power','平均功率')+' · TX '+m.tx_power.toFixed(3)+' · RX '+m.rx_power.toFixed(3)+' '+t('(incl. noise)','（含噪）')}/>
      {ofdm&&<Chart title={t('Subcarrier allocation','子载波分配')} legend={false} x={{name:t('Carrier index','子载波索引'),min:-p.fft/2,max:p.fft/2}}
        y={{name:t('Active','启用'),interval:1}} series={[{type:'bar',data:r.active.map(x=>[x,1]),color:aqua}]}
        note={r.active.length+' / '+p.fft+' · '+t('Time sample SNR','采样点信噪比')+' '+m.snr_db.toFixed(2)+' dB'}/>}
      {!ofdm&&<Chart title={t('Error distribution','误差分布')} legend={false} x={{name:t('Absolute error','绝对误差')}} y={{name:t('Count','数量'),minInterval:1}}
        series={[{type:'bar',data:r.histogram,color:aqua}]} note={t('All simulated symbols · 32 equal-width bins','全部仿真符号 · 32 个等宽区间')}/>}
      <Chart title={t('Error vector magnitude','误差矢量幅度')} legend={false} x={{name:t('Symbol index','符号索引')}} y={{name:t('Absolute error','绝对误差')}}
        series={[line('Error',xy(r.errors),purple)]} note={t('Absolute error after equalization, unit reference energy','均衡后绝对误差，单位参考能量')}/>
    </div></>
}

export function Adaptive({r}:{r:Run}){
  const t=useText(),h=r.trace
  return <><div className="pair">
    <Chart title={t('Channel observations','信道观测')} x={{name:t('Slot','时隙'),max:Math.min(150,r.params.n-1)}} y={{name:'dB'}}
      series={[line(t('Actual','真实'),xy(h.actual)),line(t('Observed','观测'),xy(h.observed),purple,{lineStyle:{type:'dashed'}})]}/>
    <Chart title={t('Rate selection','速率选择')} x={{name:t('Slot','时隙'),max:Math.min(150,r.params.n-1)}} y={{name:t('Bits / symbol','比特 / 符号'),interval:1}}
      series={['Grid','Exact','Histogram'].map((key,i)=>line(key,xy(h[key]),[orange,aqua,purple][i],{step:'end'}))}/>
  </div>
  <section className="panel table strategies"><div className="panel-head"><h3>{t('Strategy comparison','策略比较')}</h3><span className="faded">{t('Top metrics show Exact','顶部指标对应 Exact')}</span></div>
    <div className="scroll" tabIndex={0} role="region" aria-label={t('Scroll to compare strategy metrics','左右滚动比较各策略指标')}><table><thead><tr>{[t('Policy','策略'),'BER',t('Gross','频谱效率'),t('Effective','有效效率'),t('Compliant','合规效率'),t('Violation','违反率'),t('Outage','中断率'),t('Switching','切换率')].map(k=><th key={k}>{k}</th>)}</tr></thead>
    <tbody>{r.policies.map(z=><tr className={z.policy==='Exact'?'focus':''} key={z.policy}>
      <td>{z.policy}</td><td>{rate(z.ber)}</td><td>{z.efficiency.toFixed(3)}</td><td>{z.effective.toFixed(3)}</td><td>{z.compliant.toFixed(3)}</td>
      <td>{pct(z.violation)}</td><td>{pct(z.outage)}</td><td>{pct(z.switches)}</td></tr>)}</tbody></table></div>
    <div className="note">{t('Rates in bit/s/Hz. Violation uses true conditional BER in active slots. A dash means no transmission.','效率单位为 bit/s/Hz。违反率按发送时隙的真实条件误码率统计。横线表示未发送。')}</div></section>
    <section className="panel ladder"><h3>{t('Exact switching thresholds','精确切换门限')}</h3>
    {r.thresholds.map((v,i)=><span key={v}>{Object.values(modes)[i]} <ArrowRight/> {v.toFixed(2)} dB</span>)}</section></>
}

export function RunInfo({r}:{r:Run}){
  const p=r.params,t=useText()
  return <div className="runinfo">{r.policies?'Block Rayleigh':modes[p.k]+' · '+p.channel}
    <ChevronRight/>{p.db} dB<ChevronRight/>{p.n.toLocaleString()} {p.lab==='adaptive'?t('slots','时隙'):t('symbols','符号')}<Clock3/>{r.elapsed} ms</div>
}
