import {useState} from 'react'
import {Download,ArrowUpRight,BookOpen} from 'lucide-react'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import {useText} from './model'

export function Library(){
  const [id,set]=useState(1), t=useText()
  const topics=[
    [t('Theory vs. simulation','理论与仿真'),t('Markers show measured BER. Lines give exact AWGN probabilities. Triangles indicate a 95% upper bound for zero observed errors.','点为实测，线为 AWGN 精确理论值。倒三角表示零错误的单侧 95% 上界。')],
    [t('Channel fading','信道衰落'),t('Compare coherent QPSK at equal average bit energy. The Rician K-factor is 6 dB. Triangles denote upper bounds.','等平均比特能量下比较相干 QPSK。莱斯 K 因子为 6 dB。倒三角表示上界。')],
    [t('Modulation order','调制阶数'),t('Compare uncoded correct-bit rate against a BER limit of 0.001. Logarithmic axes omit zero counts.','比较未编码正确比特率与 0.001 误码率约束。对数坐标省略零错误点。')],
    [t('Multipath OFDM','多径 OFDM'),t('The last echo arrives 12 samples late. Added prefix length reduces payload efficiency.','最后一条回波延迟 12 个采样点。增加前缀长度会降低传输效率。')],
    [t('Adaptive modulation','自适应调制'),t('Paired trials share the same channels, data and noise. The dotted line shows the 0.001 BER target.','配对试验共享信道、数据和噪声。虚线表示 0.001 误码率目标。')],
    [t('Imperfect feedback','非理想反馈'),t('Violation among active slots at 18 dB. Each panel varies one impairment, holding the other at zero.','18 dB 下发送时隙中的违反率。每幅图单独改变一项误差，另一项为零。')]
  ]
  return <div className="workspace"><aside className="panel studies">{topics.map(([v],i)=><button className={id===i+1?'chosen':''} key={v} onClick={()=>set(i+1)}><b>0{i+1}</b>{v}</button>)}
    <a href="./results/manifest.json" target="_blank" rel="noopener">{t('Run manifest','运行记录')}<ArrowUpRight/></a></aside>
    <section className="panel study"><h2>{topics[id-1][0]}</h2>
    <p>{topics[id-1][1]}</p><img src={'./results/figures/e'+id+'.png'} alt={topics[id-1][0]}/>
    <div className="actions">{['data','summaries','figures'].map((s,i)=><a className="button" key={s} download href={'./results/'+s+'/e'+id+(i===2?'.png':'.csv')}><Download/>{[t('Raw CSV','原始 CSV'),t('Summary CSV','汇总 CSV'),t('Figure PNG','图表 PNG')][i]}</a>)}</div>
    <p>{t('Full protocol · 10 independent repeats per setting. Summary CSV includes 95% interval half-widths.','完整实验 · 每种配置独立重复 10 次。汇总 CSV 包含 95% 置信区间半宽。')}</p></section></div>
}
export function Theory(){
  const t=useText()
  const sections=[
    [t('Symbol and bit energy','符号与比特能量'),String.raw`E_s=1,\quad \frac{E_s}{N_0}=k\frac{E_b}{N_0},\quad k=\log_2 M`,
      t('A Gray word indexes unit-average-energy points. In the single-carrier lab, symbol SNR is the nominal ratio before fading. Independent real and imaginary noise components each have half the total variance.','Gray 码映射到平均能量为一的星座。单载波符号信噪比在衰落前定义。噪声实部、虚部分别占一半方差。')],
    [t('Coherent detection','相干检测'),String.raw`y=h x+n,\quad \hat{x}=y/h,\quad P_b=Q\left(\sqrt{2E_b/N_0}\right)`,
      t('The error expression is exact for BPSK and Gray QPSK in AWGN. Higher orders sum Gaussian decision-region probabilities weighted by Gray distances. Ideal receiver CSI enables zero forcing but deep fades amplify noise.','该误码公式适用于 AWGN 下 BPSK 和 Gray QPSK。高阶调制按 Gray 距离加权各判决区概率。接收机已知信道，深衰落会放大迫零均衡后的噪声。')],
    [t('Error metrics','误差指标'),String.raw`\mathrm{EVM}=\sqrt{\frac{\sum_i |\hat{x}_i-x_i|^2}{\sum_i |x_i|^2}},\qquad \hat{P}_b=\frac{N_{err}}{N_{bits}}`,
      t('SER counts erroneous symbols. Zero observed errors do not prove zero risk. For independent symbols, a one-sided 95% upper limit on symbol error also bounds BER. The sweep uses independent seeds.','SER 统计错误符号。零观测错误无法证明风险为零。独立符号下，符号错误率的单侧 95% 上界也约束 BER。扫描使用独立种子。')],
    [t('OFDM energy accounting','OFDM 能量核算'),String.raw`\eta=\frac{kN_a}{N+L},\quad \frac{E_b}{N_0}=\frac{E_s}{N_0}\frac{N+L}{kN},\quad \mathrm{SNR}=\frac{N_a E_s}{N N_0}`,
      t('Unitary transforms, N bins, Na active, L prefix samples. Static taps at 0, 3, 7, 12 samples have relative powers 0, −3, −6, −9 dB. PAPR uses useful samples at 1×.','酉变换，N 个频点，其中 Na 个有效，前缀 L 点。抽头延迟依次为 0、3、7、12 点，相对功率依次为 0、−3、−6、−9 dB。峰均比使用 1 倍采样的有效段。')],
    [t('Causal adaptation','因果自适应'),String.raw`k_t=\max\left(\{0\}\cup\{k:P_b(k,\hat{\gamma}_t)\leq p_0\}\right)`,
      t('Exact uses the latest available channel estimate. Grid rounds thresholds up to multiples of 3 dB. Histogram learns risk from independent pairs with known statistics. Block Rayleigh fading has correlation 0.94. Each slot carries 64 symbols or stays silent.','Exact 使用最近可用信道估计。Grid 将门限向上取到 3 dB 的整数倍。Histogram 在已知统计条件下用独立样本学习风险。块瑞利衰落相关系数为 0.94，每个时隙发送 64 个符号或静默。')],
    [t('Bandwidth and rate','带宽与速率'),String.raw`\eta_{eff}=\frac{N_{bits}-N_{err}}{N_{uses}},\qquad R_{est}=B\eta_{eff}`,
      t('The rate estimate assumes a nominal 1 MHz resource and counts correct uncoded bits. It excludes framing and retries. Single-carrier plots reconstruct symbol samples with a raised-cosine pulse for display only.','以名义 1 MHz 资源计算未编码正确比特数，忽略成帧与重传。单载波图用升余弦脉冲重建符号采样，仅用于显示。')]
  ]
  return <div className="pair theory">{sections.map(([name,eq,p])=><section className="panel" key={name}><h3><BookOpen/>{name}</h3>
    <div dangerouslySetInnerHTML={{__html:katex.renderToString(eq,{displayMode:true})}}/><p>{p}</p></section>)}</div>
}
