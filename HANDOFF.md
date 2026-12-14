# Handoff · browser release

The project owner requested the EchoFree publishing model on 14 December 2026. The intended source repository is [CtsuAd/WaveLab](https://github.com/CtsuAd/WaveLab) on main, with the [standalone lab](https://ctsuad.github.io/WaveLab/) on gh-pages. The personal site has a separate repository. Only the WaveLab section needs updating. Keep the original brief and all personal materials out of both publication trees.

The four local phases are complete. Windows, CPython 3.12.14 in .venv and Node 24 are the working environment. The local version uses wavelab and backend. Its six Python studies are retained in results. The frontend/src/simulation modules compute fresh simulations in a Web Worker for the static build. Identical seeds produced matching bit counts, decisions and outage in 33 cross-runtime checks. The Python suite passed 33 cases. Local Chrome checks covered both builds. The study assumes unit symbol energy, perfect receive CSI and causal transmitter feedback.

Read [the browser guide](docs/Browser.md) before rebuilding. Check git status and the live site before updating. Keep repository permissions and project licensing unchanged unless the owner directs otherwise.

Next verification command

    node frontend/check-pages.mjs --live --portfolio
