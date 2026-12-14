# WaveLab 交互式数字通信仿真与自适应调制研究平台

[**直接打开 WaveLab 网页版 ↗**](https://ctsuad.github.io/WaveLab/) · [在线使用](docs/在线使用.md) · [English](README.md) · [Windows 启动指南](docs/Windows启动说明.md) · [中文学习手册](docs/WaveLab_Guide.pdf) · [可编辑手册](docs/WaveLab_Guide.docx) · [英文报告](docs/WaveLab_Report.pdf) · [可编辑报告](docs/WaveLab_Report.docx)

一个发射机只知道过去的信道质量时，能否在控制误码率的同时提高频谱效率？WaveLab 提供直接在浏览器中计算的在线版和基于 Python 的 Windows 版。两版都可以调整参数，观察误码、频谱和自适应策略的变化。六组正式实验由 Python 生成。

[![点击进入 16-QAM 实验室](screenshots/browser.png)](https://ctsuad.github.io/WaveLab/)

## 在线体验与本地运行

从[个人主页](https://ctsuad.github.io/#wavelab)点击 WaveLab 标题或 **Open the signal lab**，即可直接使用。在线版无需安装软件，仿真在当前浏览器的后台线程中运行。右上角可以切换中文。如需离线使用和批量复现，按下方步骤运行本地版。

Windows 下解压整个目录，双击 **Start_WaveLab.cmd**。新副本推荐 64 位 Python 3.12，首次需要联网安装锁定依赖，之后核心功能离线可用。浏览器自动打开本机地址，右上角切换中文。在启动窗口按 Ctrl+C 关闭服务。无需显卡、账户、数据库或全局 Node 环境。

在“信号实验室”固定当前配置，改变信噪比后再次运行。按住 Ctrl 滚轮缩放，拖动平移，双击复位。CSV 包含当次参数、指标和绘图预览。正式实验完整逐次记录在“实验中心”下载。

## 功能和架构

| 模块 | 可操作内容 |
| --- | --- |
| 信号与信道 | 四种调制，AWGN、瑞利和莱斯衰落，I/Q、星座、时域、功率谱、误码扫描和误差分布 |
| [OFDM 实验室](screenshots/ofdm.png) | FFT 点数、循环前缀、频率响应、有效子载波、均衡和峰均比 |
| [自适应调制](screenshots/adaptive.png) | 固定模式、两种门限和直方图风险预测，比较时延、估计误差、切换率与中断率 |
| [实验中心](screenshots/experiments.png) | 六幅正式图、原始记录、统计汇总和运行配置 |
| 原理 | KaTeX 离线排版的公式与模型说明 |

[wavelab](wavelab) 负责调制、信道、链路和策略。[backend](backend/app.py) 用 FastAPI 校验参数并返回指标和绘图数据。[frontend](frontend/src) 使用 React、TypeScript、ECharts 和 KaTeX。[experiments](experiments) 用同一组核心函数批量运行并绘图。[configs](configs/protocol.json) 记录试验规模与种子。生产前端已随项目提供。

## 数学假设

均匀星座满足 $E_s=1$。无编码单载波下 $E_s/N_0=kE_b/N_0$，复噪声每个实分量的方差均为 $N_0/2$。精确误码率通过所有判决区间的高斯概率和 Gray 汉明距离求和。接收端假设已知真实信道，反馈误差只影响发射端。

OFDM 使用酉变换。有效子载波数为 $N_a$，变换长度为 $N$，前缀为 $C$。名义频谱效率与含前缀开销的每比特平均能量满足

$$
\eta=\frac{kN_a}{N+C},\qquad E_b=\frac{E_s(N+C)}{kN}.
$$

估算吞吐量按名义 1 MHz 资源计算传对的未编码比特，未考虑协议头、纠错和重传。静默占用时间。违反率只在发送时隙中统计真实条件误码概率超标的比例，中断率统计全部时隙中的静默比例。

## 六组实验结果

完整协议包含 433 种条件，每种独立重复十次。平均 BER 为各次有效误码率的等权均值，发送量不同时与合并计数不同。零观测错误不能证明真实概率为零。独立符号情况下报告单侧保守上界，相关衰落情况仅说明样本有限。

1. [理论误码率](results/figures/e1.png)　30 个累计至少 100 个错误的点中，28 个逐点 95% 区间覆盖理论值。另两个是 8 dB 的 BPSK 和 10 dB 的 16-QAM。
2. [平坦衰落](results/figures/e2.png)　QPSK 在每比特 10 dB 时，瑞利与莱斯误码率分别约为 0.02315 和 0.00504。
3. [调制阶数](results/figures/e3.png)　符号信噪比 18 dB 时，16-QAM 满足千分之一目标，64-QAM 未满足。
4. [多径 OFDM](results/figures/e4.png)　12 点前缀覆盖末径。无噪声时全部恢复，有噪声且每频点为 24 dB 时仍有约 0.00690 误码率。
5. [即时反馈](results/figures/e5.png)　平均符号信噪比 18 dB、目标千分之一时，Exact 达到 2.856 bit/s/Hz，平均误码率 0.000162，中断率 7.08%。相对 Grid 的配对增益为 0.4413 bit/s/Hz，95% 区间为 0.4231 至 0.4596。四种始终发送的固定模式均未达到该目标。
6. [反馈扰动](results/figures/e6.png)　另一批种子上，Exact 延迟一个时隙后，误码率从 0.000163 升至 0.003716。Histogram 降至 0.000391，代价是 38.73% 的中断率。

## 测试与复现

[验收记录](docs/Verification.md)　两个 Windows Python 环境分别通过 33 项测试。

先运行一次启动脚本，再在根目录 PowerShell 执行。完整模式会覆盖正式结果，修改协议前请复制原结果。

```powershell
.\.venv\Scripts\python.exe -m pytest
.\.venv\Scripts\python.exe -m experiments.check
.\.venv\Scripts\python.exe -m experiments.run --mode quick
.\.venv\Scripts\python.exe -m experiments.run --mode full
.\.venv\Scripts\python.exe -m experiments.plot
```

快速模式写入 results/quick。正式结果分为[逐次数据](results/data)、[统计汇总](results/summaries)、[绘图](results/figures)和[运行记录](results/manifest.json)。前端重新构建和 Chrome 自动化验证需要 Node 24，参见[英文开发步骤](README.md#reproducibility-and-tests)。

## 局限与后续方向

目前没有实测链路、纠错编码、同步偏差或接收端导频估计。单载波波形采用显示用插值。OFDM 只研究一组固定抽头，峰均比按原速率采样。Histogram 已知干扰统计，区间未纳入重新训练的波动。后续可先限制最大中断率，单独校准时延安全余量，再用新种子和不同信道相关性测试稳定性。

## 参考资料与贡献说明

理论参考包括 [Tse 与 Viswanath 教材](https://web.stanford.edu/~dntse/wireless_book.html)、[Goldsmith 与 Chua 论文](https://doi.org/10.1109/26.634685)、[MathWorks 误码率公式](https://www.mathworks.com/help/comm/ug/analytical-expressions-used-in-berawgn-function-and-bit-error-rate-analysis-app.html)和 [NIST 二项分布资料](https://www.itl.nist.gov/div898/software/dataplot/refman2/auxillar/exacbino.htm)。

项目需求由使用者提供。Codex 完成首版软件、实验运行、自动化测试与文档，另有独立 AI 数值复核。尚无使用者独立复验记录。技术报告未发表、未经同行评审。GitHub 的 main 分支保存源码与研究结果，gh-pages 分支提供在线实验室。尚未选择开源许可证。
