import {useState} from 'react'
import {Dices,RotateCcw,Play,SlidersHorizontal,LoaderCircle} from 'lucide-react'
import {defaults,modes,Params,useText} from './model'

export function Controls({p,change,run,busy,dirty}:{p:Params,change:(p:Params)=>void,run:(p:Params)=>void,busy:boolean,dirty:boolean}){
  const t=useText(),multi=p.lab==='ofdm',auto=p.lab==='adaptive'
  const [invalid,setInvalid]=useState(false)
  const edit=(key:keyof Params,value:string|number)=>{
    const updated={...p,[key]:value}
    if(key==='fft') updated.cp=Math.min(p.cp,updated.fft)
    setInvalid(false);change(updated)
  }
  const range=(key:keyof Params,name:string,min:number,max:number,unit='',step=1)=>
    <div className="field"><label htmlFor={key}>{name}<output>{p[key]} {p[key]===1&&unit==='slots'?'slot':unit}</output></label>
    <input type="range" id={key} min={min} max={max} value={p[key]} step={step}
      style={{background:'linear-gradient(to right,var(--cyan) '+(Number(p[key])-min)*100/(max-min)+'%,#314054 0%)'}}
      onChange={e=>edit(key,+e.target.value)}/>
    <div className="ends"><span>{min} {unit}</span><span>{max} {unit}</span></div></div>
  const number=(key:'n'|'seed',name:string,min:number,max:number)=>
    <div className="field"><label htmlFor={key}>{name}</label><div className="numeric">
    <input type="number" required min={min} max={max} id={key} value={Number.isNaN(p[key])?'':p[key]}
      onChange={e=>edit(key,e.target.valueAsNumber)}/>
    {key==='seed'&&<button type="button" title={t('Random seed','随机种子')} onClick={()=>edit(key,Math.floor(Math.random()*1e7))}><Dices/></button>}</div></div>
  return <form className="panel controls" onSubmit={e=>{e.preventDefault();run(p)}} onInvalid={()=>setInvalid(true)}>
    <div className="panel-head"><SlidersHorizontal/><h3>{t('Parameters','仿真参数')}</h3>
      <button type="button" className="reset" disabled={busy} onClick={()=>{setInvalid(false);const q=defaults(p.lab);change(q);run(q)}}><RotateCcw/>{t('Reset','重置')}</button></div>
    <fieldset disabled={busy}>
      {auto?<div className="field"><label>{t('Target BER','目标误码率')}</label>
        <div className="segments">{[.01,.001].map(a=><button type="button" key={a} className={p.target===a?'on':''} onClick={()=>edit('target',a)}>{a}</button>)}</div></div>:
      <><div className="field"><label>{t('Modulation','调制方式')}</label>
        <div className="segments mod">{Object.entries(modes).map(([key,v])=><button type="button" key={key} className={p.k===+key?'on':''} onClick={()=>edit('k',+key)}>{v}</button>)}</div></div>
      <div className="field"><label htmlFor="channel">{t('Channel model','信道模型')}</label>
        <select id="channel" value={p.channel} onChange={e=>edit('channel',e.target.value)}>
          {(multi?['Multipath','AWGN']:['AWGN','Rayleigh','Rician']).map(c=><option key={c}>{c}</option>)}</select></div></>}
      {range('db',auto?t('Mean symbol SNR','平均符号信噪比'):t('Symbol SNR','符号信噪比'),-5,35,'dB',.5)}
      {p.channel==='Rician'&&range('k_db',t('Rician K-factor','莱斯 K 因子'),-10,30,'dB')}
      {multi&&<><div className="field"><label htmlFor="fft">FFT {t('size','点数')}</label><select id="fft" value={p.fft} onChange={e=>edit('fft',+e.target.value)}>{[32,64,128,256].map(n=><option key={n}>{n}</option>)}</select></div>
        {range('cp',t('Cyclic prefix','循环前缀'),0,p.fft)}</>}
      {auto&&<>{range('sigma',t('Estimation error SD','估计误差标准差'),0,6,'dB',.5)}{range('delay',t('Feedback delay','反馈延迟'),0,16,t('slots','时隙'))}</>}
      {number('n',auto?t('Time slots','时隙数'):multi?t('OFDM symbols','OFDM 符号数'):t('Number of symbols','符号数'),32,auto?5000:multi?2000:200000)}
      {number('seed',t('Random seed','随机种子'),0,2147483647)}
      {invalid&&<small role="alert">{t('Check the highlighted field and allowed range.','请检查输入范围。')}</small>}
      <button type="submit" className="primary">{busy?<LoaderCircle className="spin"/>:<Play fill="currentColor"/>}{busy?t('Simulating…','计算中…'):t('Run simulation','运行仿真')}</button>
      {dirty&&!busy&&<small className="dirty">{t('Inputs changed. Run to update results.','参数已修改，请重新运行以更新结果。')}</small>}
    </fieldset>
  </form>
}
