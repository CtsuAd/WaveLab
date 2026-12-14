import {lazy,Suspense,useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Activity,Layers3,FlaskConical,BookOpen,GitFork,Download,Columns2,X,Languages,LoaderCircle,Check,Pin,Github} from 'lucide-react'
import {Chinese,useText,Page,Params,Run,defaults,download,rate,modes,pct} from './model'
import {inBrowser,run} from './engine'
import {Controls} from './Controls'
import {Adaptive,Signals,Metrics,RunInfo} from './Results'
import './style.css'

const Library=lazy(()=>import('./Library').then(m=>({default:m.Library})))
const Theory=lazy(()=>import('./Library').then(m=>({default:m.Theory})))

function LabView({lab,online}:{lab:Params['lab'],online:(v:boolean)=>void}){
  const t=useText()
  const [p,set]=useState(defaults(lab)),[r,result]=useState<Run>(),[pin,save]=useState<Run>()
  const [busy,working]=useState(false),[err,error]=useState('')
  const current=useRef<AbortController|null>(null)
  const send=async (q:Params)=>{
    current.current?.abort()
    const controller=new AbortController()
    current.current=controller
    working(true);error('')
    try{
      const data=await run(q,controller.signal)
      if(controller.signal.aborted)return
      result(data);online(true)
    }catch(e){
      if(controller.signal.aborted)return
      if(inBrowser) error(t('Could not start the simulator. Reload the page and try again.','浏览器计算模块启动失败，请刷新页面重试。'))
      else error(e instanceof TypeError?t('Cannot reach the local engine. Restart WaveLab and try again.','无法连接本地引擎，请重启 WaveLab 后重试。'):String(e))
      online(false)
    }finally{if(!controller.signal.aborted)working(false)}
  }
  useEffect(()=>{send(p);return ()=>current.current?.abort()},[])
  const dirty=!!r&&Object.keys(p).some(k=>p[k as keyof Params]!==r.params[k as keyof Params])
  const title=lab==='signal'?t('Signal playground','信号实验室'):lab==='ofdm'?t('OFDM lab','OFDM 实验室'):t('Adaptive modulation','自适应调制')
  return <>
    <div className="heading"><div><h1>{title}</h1>{r&&<RunInfo r={r}/>}</div>
      <div className="actions"><button className="button" disabled={!r||busy} onClick={()=>save(pin?undefined:r)}>{pin?<X/>:<Columns2/>}{pin?t('End comparison','结束对比'):t('Compare','对比')}</button>
        <button className="button" disabled={!r||busy} onClick={()=>r&&download(r)}><Download/>{t('Export CSV','导出 CSV')}</button></div></div>
    <div className="workspace">
      <div><Controls p={p} change={set} run={send} busy={busy} dirty={dirty}/>
        <div className="status">{busy?<><LoaderCircle className="spin"/>{t('Computing results','正在计算')}</>:err?t('Run failed','计算失败'):r?<><Check/>{t('Simulation complete','仿真完成')}</>:null}</div></div>
      <div className="results" aria-busy={busy}>
        {busy&&<progress aria-label="Running"/>}{err&&<div role="alert">{err}</div>}
        {pin&&r&&<section className="panel table"><div className="panel-head"><Pin/><h3>{t('Baseline saved. Change parameters and run again.','已固定基准。修改参数后再次运行以比较。')}</h3></div>
          <div className="scroll"><table><thead><tr><th>{t('Configuration','配置')}</th><th>BER</th><th>bit/s/Hz</th><th>{lab==='adaptive'?t('Outage','中断率'):'EVM'}</th></tr></thead>
          <tbody>{[pin,r].map((z,i)=><tr key={i}><td>{i?t('Current','当前'):t('Baseline','基准')} · {lab==='adaptive'?'Exact':modes[z.params.k]} · {z.params.channel} · {z.params.db} dB
          {lab==='ofdm'?' · FFT '+z.params.fft+' · CP '+z.params.cp:lab==='adaptive'?' · '+z.params.target+' · σ '+z.params.sigma+' · d '+z.params.delay:z.params.channel==='Rician'?' · K '+z.params.k_db:''} · #{z.params.seed} · {z.params.n}</td>
          <td>{rate(z.metrics.ber)}</td><td>{z.metrics.efficiency.toFixed(3)}</td><td>{lab==='adaptive'?pct(z.metrics.outage):z.metrics.evm.toFixed(2)+'%'}</td></tr>)}</tbody></table></div></section>}
        {r&&<><Metrics r={r}/>{r.metrics.errors===0&&<div className="caution">{!r.metrics.bits?t('All slots silent. BER is undefined.','全部时隙静默，误码率无定义。'):t('No errors observed. More samples are needed to resolve small error rates.','未观察到错误，需增加样本才能分辨低误码率。')}</div>}
          {lab==='adaptive'?<Adaptive r={r}/>:<Signals r={r}/>}</>}
      </div>
    </div></>
}

function App({toggle}:{toggle:()=>void}){
  const t=useText(),[online,status]=useState<boolean>(),[page,select]=useState<Page>('signal')
  const pages=[['signal',Activity,t('Signal Lab','信号实验室')],['ofdm',Layers3,t('OFDM Lab','OFDM 实验室')],['adaptive',GitFork,t('Adaptive','自适应')],['studies',FlaskConical,t('Experiments','实验中心')],['theory',BookOpen,t('Theory','原理')]] as const
  const short:Record<Page,string>={signal:t('Signal','信号'),ofdm:'OFDM',adaptive:t('Adaptive','自适应'),studies:t('Studies','实验'),theory:t('Theory','原理')}
  return <><header><div className="top"><div className="brand"><img src="./mark.svg" alt=""/>WaveLab</div>
    <nav>{pages.map(([key,Icon,name])=><button key={key} aria-label={name} aria-current={key===page?'page':undefined} className={key===page?'active':''} onClick={()=>select(key)}><Icon/><span>{name}</span><span className="condensed">{short[key]}</span></button>)}</nav>
    <div className={'engine '+(online?'online':'')}><i/>{online===undefined?t('Connecting','连接中'):online?(inBrowser?t('In browser','浏览器计算'):t('Engine online','引擎在线')):t('Offline','离线')}</div>
    {inBrowser&&<a className="source" href="https://github.com/CtsuAd/WaveLab" aria-label={t('Source on GitHub','GitHub 源码')} title={t('Source on GitHub','GitHub 源码')}><Github/></a>}
    <button className="lang" onClick={toggle}><Languages/>{t('中文','EN')}</button></div></header>
    <main><Suspense fallback={<progress aria-label="Loading"/>}>{page==='studies'?<><div className="heading"><h1>{t('Experiment center','实验中心')}</h1></div><Library/></>:page==='theory'?<><div className="heading"><h1>{t('Theory & assumptions','原理与假设')}</h1></div><Theory/></>:<LabView key={page} lab={page} online={status}/>}</Suspense></main></>
}
const languageKey=inBrowser?'wavelab-language':'language'
function Root(){
  const [zh,set]=useState(()=>{try{return localStorage.getItem(languageKey)==='zh'}catch{return false}})
  useEffect(()=>{document.documentElement.lang=zh?'zh-CN':'en';try{localStorage.setItem(languageKey,zh?'zh':'en')}catch{/* storage can be disabled */}},[zh])
  return <Chinese.Provider value={zh}><App toggle={()=>set(!zh)}/></Chinese.Provider>
}
createRoot(document.getElementById('root')!).render(<Root/>)
