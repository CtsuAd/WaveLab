# WaveLab in a browser

[Open the lab](https://ctsuad.github.io/WaveLab/) · [Project repository](https://github.com/CtsuAd/WaveLab) · [Portfolio](https://ctsuad.github.io/#wavelab)

The GitHub Pages version runs without a Python server. Its UI is shared with the local app. The green **In browser** label appears after a Web Worker returns a simulation. Enter a seed and change the modulation, channel, symbol SNR or feedback parameters to run a fresh calculation. The experiments tab loads the six archived Python studies, which remain distinct from the interactive calculation.

## How it works

- [Engine selection](../frontend/src/engine.ts) is set at build time. The Windows build sends requests to the local FastAPI service. The Pages build starts a dedicated module worker and terminates it on completion or when switching tabs. No simulation input is posted to a remote service.
- [The random generator](../frontend/src/simulation/random.ts) uses an integer seed pool and PCG XSL-RR 128/64. It splits the state into eight 16-bit limbs for exact multiply-accumulate operations and constructs 256 Gaussian strips by recurrence. It follows the particular NumPy sampling sequence used by these links. The implementation is not a general replacement for the NumPy random API.
- [The link models](../frontend/src/simulation/links.ts) use identical symbol conventions, active bins, static taps and cyclic prefixes. [The transforms](../frontend/src/simulation/spectral.ts) implement radix-2 FFTs, raised-cosine display reconstruction and a two-sided Welch density using a periodic Hann window.
- [Adaptive selection](../frontend/src/simulation/adaptive.ts) separates causal observations from scoring. The histogram is trained on 100,000 independent pairs with seed 81439. All policies share the channel, source bits and noise of each test slot. The simulator reports a missing BER during complete outage.
- Browser CSV previews retain floating-point values at native precision. The Python API rounds the displayed I/Q samples, spectrum and some traces. Timings vary by device. Use the pinned Python environment for formal batch reproduction.

## Build and verify

Use Node.js 24 and the Python environment described in the [README](../README.md). From the repository root run the following commands.

```powershell
npm.cmd ci --prefix frontend
.\.venv\Scripts\python.exe scripts/notices.py
npm.cmd run build:pages --prefix frontend
.\.venv\Scripts\python.exe scripts/check_browser_math.py
npm.cmd run test:pages --prefix frontend
```

The last command launches headless Chrome against a temporary HTTP server at a project subpath. To explore the site manually, run `.\.venv\Scripts\python.exe -m http.server 8080 --bind 127.0.0.1 --directory frontend/pages` and open [localhost](http://127.0.0.1:8080/). A web server is necessary for JavaScript modules and the worker.

Only the generated **contents** of frontend/pages belong on the gh-pages branch. [The asset selection script](../frontend/assemble-pages.mjs) includes the application, notices, manifest, and six sets of data, summaries and plots. The local environment, user materials and temporary results stay outside that tree. GitHub Pages serves the root of gh-pages. See [GitHub's publishing source guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

After deployment, the following command exercises the actual lab and portfolio click path with Chrome.

```powershell
node frontend/check-pages.mjs --live --portfolio
```

## Numerical checks

The cross-runtime suite compares 33 configurations. It covers every constellation, three flat channels, four FFT sizes, short and full prefixes, both BER targets, feedback impairment, silence and boundary seeds. The initial check found the same bit counts, errors, modulation choices and outage rates for all pairs. The maximum absolute difference over one million paired normal draws was about $4.0\times10^{-15}$. These comparisons exercise a finite set of cases. Round-off near a decision boundary can affect individual decisions.

## Implementation references

See [NumPy PCG64](https://numpy.org/doc/stable/reference/random/bit_generators/pcg64.html), the [SeedSequence specification and implementation](https://github.com/numpy/numpy/blob/main/numpy/random/bit_generator.pyx), [PCG64 output conventions](https://github.com/numpy/numpy/blob/main/numpy/random/src/pcg64/pcg64.h), [normal sampling conventions](https://github.com/numpy/numpy/blob/main/numpy/random/src/distributions/distributions.c) and the bundled [third-party notices](../frontend/THIRD_PARTY_NOTICES.txt).
