import {useEffect,useRef,useState,ReactNode} from 'react'
import * as ec from 'echarts/core'
import {LineChart,ScatterChart,BarChart} from 'echarts/charts'
import {GridComponent,TooltipComponent,DataZoomComponent,LegendComponent,MarkLineComponent} from 'echarts/components'
import {CanvasRenderer} from 'echarts/renderers'
import {Download,Maximize2,Minimize2,RotateCcw} from 'lucide-react'
import {useText} from './model'
ec.use([LineChart,ScatterChart,BarChart,GridComponent,TooltipComponent,DataZoomComponent,LegendComponent,MarkLineComponent,CanvasRenderer])
export const aqua='#38e0cf',blue='#549fff',purple='#a48bff',orange='#ffb261'
export const line=(name:string,data:unknown[],color=aqua,extra:object={})=>({
  type:'line',name,data,showSymbol:false,lineStyle:{width:1.6},itemStyle:{color},color,...extra
})
export const xy=(y:number[],offset=0)=>y.map((v,i)=>[i+offset,v])
const axis={type:'value',nameLocation:'middle',nameTextStyle:{color:'#93a7bd',fontSize:11},
  axisLabel:{color:'#92a4bb',fontSize:10.5,fontFamily:'Consolas, monospace',hideOverlap:true},
  splitLine:{lineStyle:{color:'#243346',width:.8}},axisLine:{show:false},axisTick:{show:false},splitNumber:5}
type Props={title:string,children?:ReactNode,series:object[],x?:object,y?:object,note?:ReactNode,
  cls?:string,scatter?:boolean,legend?:boolean,compact?:boolean}
function padding(chart:ec.ECharts){
  const gap=chart.getWidth()-87-(chart.getHeight()-81)
  return {left:61+Math.max(gap/2,0),right:26+Math.max(gap/2,0),
          top:33+Math.max(-gap/2,0),bottom:48+Math.max(-gap/2,0)}
}
export function Chart({title,children,series,x,y,note,cls='',scatter=false,legend=true,compact=false}:Props) {
  const t=useText(),box=useRef<HTMLDivElement>(null),plot=useRef<ec.ECharts|null>(null)
  const [large,set]=useState(false),[zoom,zoomed]=useState(false)
  useEffect(()=>{
    const target=box.current!,chart=ec.init(target,undefined,{renderer:'canvas'})
    plot.current=chart
    const observer=new ResizeObserver(()=>{
      chart.resize()
      if(scatter) chart.setOption({grid:padding(chart)})
    })
    observer.observe(target)
    chart.on('datazoom',()=>zoomed(true))
    return ()=>{observer.disconnect();chart.dispose()}
  },[])
  useEffect(()=>{
    const esc=(e:KeyboardEvent)=>{if(e.key==='Escape')set(false)}
    if(large)window.addEventListener('keydown',esc)
    return ()=>window.removeEventListener('keydown',esc)
  },[large])
  const reset=()=>{plot.current?.dispatchAction({type:'dataZoom',start:0,end:100});zoomed(false)}
  useEffect(()=>{
    plot.current?.setOption({
      animation:false,backgroundColor:'transparent',textStyle:{fontFamily:'Segoe UI, Microsoft YaHei, sans-serif'},
      grid:{top:legend?33:15,left:compact?48:61,right:26,bottom:compact?31:48,outerBoundsMode:'none',...(scatter?padding(plot.current!):{})},
      tooltip:{trigger:scatter?'item':'axis',confine:true,backgroundColor:'#172434',borderColor:'#35485d',
        textStyle:{color:'#ebf4ff',fontSize:12},axisPointer:{type:'cross',label:{precision:3}}},
      legend:{show:legend,top:0,left:compact?31:44,itemWidth:13,itemHeight:8,itemGap:17,
        textStyle:{color:'#b5c3d5',fontSize:11},inactiveColor:'#50677e'},
      dataZoom:[{type:'inside',xAxisIndex:0,filterMode:'none',zoomOnMouseWheel:'ctrl',moveOnMouseMove:true},
        ...(scatter?[{type:'inside',yAxisIndex:0,filterMode:'none',zoomOnMouseWheel:'ctrl'}]:[])],
      xAxis:{...axis,nameGap:30,...x},yAxis:{...axis,nameGap:42,...y},series
    },true)
    zoomed(false)
  },[series,x,y,legend,scatter,compact])
  const save=()=>{
    const a=document.createElement('a')
    a.href=plot.current!.getDataURL({pixelRatio:3,backgroundColor:'#101925'})
    a.download=title+'.png';a.click()
  }
  return <section className={'panel chart '+cls+(large?' enlarged':'')}>
    <div className="panel-head"><h3>{title}</h3>{children}<div className="tools">
      {zoom&&<button title={t('Reset zoom','重置缩放')} onClick={reset}><RotateCcw/></button>}
      <button title={t('Export PNG','导出 PNG')} onClick={save}><Download/></button>
      <button title={t('Expand / collapse','放大或缩小')} onClick={()=>set(!large)}>{large?<Minimize2/>:<Maximize2/>}</button>
    </div></div>
    <div className="canvas" ref={box} onDoubleClick={reset} title={t('Ctrl + wheel to zoom · drag to pan · double-click to reset','按住 Ctrl 滚轮缩放，拖动平移，双击复位')}/>
    {note&&<div className="note">{note}</div>}</section>
}
