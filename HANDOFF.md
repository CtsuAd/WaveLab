# Handoff · browser release

WaveLab was published on 14 December 2026. [CtsuAd/WaveLab](https://github.com/CtsuAd/WaveLab) holds the source and archived studies on `main`. GitHub Pages serves the [standalone lab](https://ctsuad.github.io/WaveLab/) from the root of `gh-pages`. The [portfolio](https://ctsuad.github.io/#wavelab) links to the lab from its WaveLab title and **Open the signal lab**. The portfolio has a [separate repository](https://github.com/CtsuAd/ctsuad.github.io). Keep the original brief and all personal materials out of both publication trees.

The four local phases are complete. Windows, CPython 3.12.14 in .venv and Node 24 are the working environment. The local version uses wavelab and backend. Its six Python studies are retained in results. The frontend/src/simulation modules compute fresh simulations in a Web Worker for the static build. Identical seeds produced matching bit counts, decisions and outage in 33 cross-runtime checks. The Python suite passed 33 cases. Local Chrome checks covered both builds. The study assumes unit symbol energy, perfect receive CSI and causal transmitter feedback.

Read [the browser guide](docs/Browser.md) before rebuilding. Check git status and the live site before updating. Keep repository permissions and project licensing unchanged unless the owner directs otherwise.

Next verification command

    node frontend/check-pages.mjs --live --portfolio
