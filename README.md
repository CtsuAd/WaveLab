# WaveLab

**Interactive digital communication simulation and adaptive modulation analysis**

[**Open WaveLab in your browser ↗**](https://ctsuad.github.io/WaveLab/) · [中文说明](README_CN.md) · [Technical report](docs/WaveLab_Report.pdf) · [Editable report](docs/WaveLab_Report.docx) · [Study guide in Chinese](docs/WaveLab_Guide.pdf) · [Experiment records](results/README.md)

Try it without installing anything. Open the lab, pin the default 16-QAM run with **Compare**, lower the symbol SNR from 18 to 8 dB, then select **Run simulation**. For a second experiment, open **Adaptive** and change the feedback delay from zero to one slot.

WaveLab connects an interactive complex-baseband simulator to six reproducible experiments. Its central question is how much spectral efficiency an adaptive link can sustain at a target bit error rate when the transmitter has imperfect channel information.

At a mean symbol SNR of 18 dB and a BER target of 0.001, precise thresholds delivered **2.856 bit/s/Hz** with current feedback. One slot of delay pushed mean BER above the target. A fitted risk table reduced errors but stayed silent in **38.73%** of slots. These results come from the paired Rayleigh protocols below.

[![Try the interactive 16-QAM signal lab](screenshots/browser.png)](https://ctsuad.github.io/WaveLab/)

## Motivation and features

A receiver may recover most bits correctly and still violate an application's reliability requirement. WaveLab exposes the bits, decisions and selection rules behind each aggregate. The [web app](docs/Browser.md) computes in a Web Worker. The Windows application uses a local Python process. Core operation requires no GPU, account, cloud service or external API.

| Workspace | What to inspect |
| --- | --- |
| Signal Lab | BPSK, Gray QPSK, 16-QAM and 64-QAM. AWGN, independent Rayleigh or Rician fading, BER sweep, raw and equalized I/Q, PSD, bit errors and EVM |
| OFDM Lab | FFT size, cyclic prefix, active tones, static multipath, frequency response, constellation and sampled PAPR distribution |
| Adaptive | Four fixed modes, conservative Grid, Exact thresholds and independent Histogram regression. Feedback delay, observation error, switching, outage and violations |
| Experiments | Six saved studies with original repeat records, confidence summaries and English figures |
| Theory | Locally rendered equations, energy conventions and modeling assumptions |

Pin a result with **Compare**, change the input, then run again. Hover for values, hold Ctrl while scrolling to zoom, drag to pan and double-click to reset. PNG exports capture the plot. The run CSV includes configuration, metrics and chart previews. Formal CSV records are available separately in Experiments.

[OFDM screenshot](screenshots/ofdm.png) · [Adaptive screenshot](screenshots/adaptive.png) · [Experiment browser](screenshots/experiments.png) · [1920 × 1080](screenshots/signal-1920.png)

## Local installation and quick start

On Windows use 64-bit Python 3.12 or 3.14. Extract the whole project and double-click **Start_WaveLab.cmd**. The launcher creates a local virtual environment if needed, installs pinned dependencies on first use and opens the loopback address printed in the console. Installation requires network access. Afterwards the prebuilt UI and numerical engine run offline. Stop the server with Ctrl+C in the launcher window.

Manual setup from the repository root in PowerShell follows. Choose an installed Python version for the first command.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe launch.py
```

The default URL is [127.0.0.1:8765](http://127.0.0.1:8765). A busy port triggers automatic fallback. Use `launch.py --no-browser` to keep the browser closed, or `Start_WaveLab.cmd --check` for a short HTTP probe.

## Architecture

| Path | Responsibility |
| --- | --- |
| [wavelab](wavelab) | Stateless NumPy/SciPy kernels, map and slice, exact risk, channels, OFDM, adaptive policies and metrics |
| [Browser simulation](frontend/src/simulation) | Seeded TypeScript implementation for static hosting with cross-runtime tests |
| [backend](backend/app.py) | Validated FastAPI requests, bounded chart previews, same-origin static delivery |
| [frontend](frontend/src) | React, TypeScript, Vite, ECharts and KaTeX. Prebuilt assets live in frontend/dist |
| [experiments](experiments) | Batch runner, aggregation, numerical checks and figure regeneration |
| [configs](configs/protocol.json) | Seed, repeat budgets, SNR grids and feedback perturbations |
| [results](results) | Raw CSV, summaries, PNG and measured runtime manifest |
| [tests](tests) | Exhaustive mappings, distribution checks, interval integration, channel timing and API behavior |

The desktop API exposes `GET /api/health` and `POST /api/run`. A minimal request body is `{"lab":"signal","k":4,"db":18,"n":32000,"seed":42}`. For OFDM set the lab to `ofdm`, use at most 2,000 blocks and select AWGN or Multipath. Adaptive uses the Rayleigh channel and at most 5,000 slots. See [the request schema](backend/app.py).

## Mathematical background

The uniformly distributed alphabet has $E_s=1$. For an uncoded single carrier, $E_s/N_0=kE_b/N_0$ with $k=\log_2 M$. Each real component of proper complex noise has variance $N_0/2$. The coherent receiver divides by the true gain. Exact AWGN bit risk integrates every one-dimensional decision interval with the corresponding Gray Hamming distance. No nearest-neighbor approximation is used.

OFDM uses unitary modulation and demodulation, $N_a$ active bins, $N$ transform samples and $C$ prefix samples. The nominal efficiency and mean energy per bit including the guard are

$$
\eta=\frac{kN_a}{N+C},\qquad E_b=\frac{E_s(N+C)}{kN}.
$$

Transmitted energy per active symbol stays fixed across policies. A silent slot contributes zero bits and consumes time. The effective rate counts correct uncoded bits per nominal channel use. The interface uses a 1 MHz reference for estimated throughput. It excludes packet framing, coding and retransmissions. Receiver CSI is perfect. Feedback impairments affect only the transmitter.

## Experimental results

Each study uses ten independent repeats. Rates are unweighted means of the defined repeat rates. The paired difference for Exact minus Grid at 18 dB was **0.4413 bit/s/Hz**, with a 95% interval from 0.4231 to 0.4596. None of the always-on modes met the mean target of 0.001 at that point. Studies 5 and 6 use separate test seeds.

| Study | Main observation | Repeat data | Figure |
| --- | --- | --- | --- |
| 1. Gaussian reference | 28 of 30 points with at least 100 errors covered theory in pointwise 95% intervals | [CSV](results/data/e1.csv) | [BER](results/figures/e1.png) |
| 2. Fading | QPSK at 10 dB per bit had BER 0.02315 under Rayleigh and 0.00504 under Rician | [CSV](results/data/e2.csv) | [Channels](results/figures/e2.png) |
| 3. Modulation order | At 18 dB per symbol, 16-QAM met the 0.001 target and 64-QAM missed it | [CSV](results/data/e3.csv) | [Rate](results/figures/e3.png) |
| 4. Prefix length | Twelve samples covered the last echo. At 24 dB the residual BER was 0.00690 | [CSV](results/data/e4.csv) | [OFDM](results/figures/e4.png) |
| 5. Perfect feedback | Exact reached 2.856 bit/s/Hz, BER 0.000162 and 7.08% outage at 18 dB | [CSV](results/data/e5.csv) | [Policies](results/figures/e5.png) |
| 6. Impairments | Exact BER rose from 0.000163 to 0.003716 after one slot of delay at 18 dB | [CSV](results/data/e6.csv) | [Violations](results/figures/e6.png) |

![Conditional BER violations versus observation noise and feedback delay](results/figures/e6.png)

## Reproducibility and tests

[Verification record](docs/Verification.md) · 33 tests passed in each of two Windows Python environments.

```powershell
.\.venv\Scripts\python.exe -m pytest
.\.venv\Scripts\python.exe -m experiments.check
.\.venv\Scripts\python.exe -m experiments.run --mode quick
.\.venv\Scripts\python.exe -m experiments.run --mode full
.\.venv\Scripts\python.exe -m experiments.plot
```

Quick writes to results/quick. Full replaces the saved records, summary files, figures and manifest. Make a copy before changing the protocol. Plotting reads saved summaries without simulating again. [The manifest](results/manifest.json) records package versions, deterministic seeds and elapsed times. See [the statistical conventions](results/README.md) for missing values, limited error counts and zero-event bounds.

[Build and verify the GitHub Pages edition](docs/Browser.md) for a standalone, browser-only deployment. Frontend development and browser tests use Node.js and Chrome. The release was built with Node 24. To use installed Edge set the environment variable WAVELAB_BROWSER to msedge.

```powershell
npm.cmd ci --prefix frontend
npm.cmd run build --prefix frontend
.\.venv\Scripts\python.exe scripts/notices.py
.\.venv\Scripts\python.exe scripts/browser_test.py
```

The browser suite starts a temporary loopback server, exercises both languages, comparisons, downloads, chart zoom, loading and recovery, and updates the screenshots. The locked JavaScript dependencies have [third-party notices](frontend/THIRD_PARTY_NOTICES.txt).

## Limitations and future work

This is a discrete-time model without physical measurements, channel coding, synchronization errors or receiver channel estimation. Single-carrier waveforms use display-only raised-cosine reconstruction. Native-rate PAPR can miss peaks. One static four-tap profile cannot represent all multipath environments. Histogram uses known observation statistics. Repeat intervals condition on that fitted table. A useful next study would constrain outage, fit a delay margin on separate calibration traces, and test on new channel correlations. A pilot-based receiver would remove the perfect-CSI assumption.

## References

1. D. Tse and P. Viswanath, [*Fundamentals of Wireless Communication*](https://web.stanford.edu/~dntse/wireless_book.html), Cambridge University Press, 2005.
2. A. J. Goldsmith and S.-G. Chua, [“Variable-rate variable-power MQAM for fading channels,”](https://doi.org/10.1109/26.634685) *IEEE Transactions on Communications*, 45(10), 1218–1230, 1997.
3. MathWorks, [Analytical Expressions Used in berawgn Function and Bit Error Rate Analysis App](https://www.mathworks.com/help/comm/ug/analytical-expressions-used-in-berawgn-function-and-bit-error-rate-analysis-app.html).
4. NIST, [Exact Binomial](https://www.itl.nist.gov/div898/software/dataplot/refman2/auxillar/exacbino.htm).

## AI assistance disclosure and project status

The project owner supplied the requirements. Codex implemented the initial software, ran the numerical and browser checks, conducted the experiments and drafted the documentation. A separate AI reviewer checked the numerical assumptions. The report is an unpublished project study. Independent human replication remains open. The public main branch contains the research project. The gh-pages branch serves the browser application. No project license has been selected.
