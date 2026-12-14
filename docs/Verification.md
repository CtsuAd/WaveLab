# Verification record · 13 December 2026

## Numerical and API checks

The Windows working environment used CPython 3.12.14. A separate copy used CPython 3.14.5, the pinned dependencies and bundled production UI. The launcher returned a local page and a successful health response, then exited in check mode. Both environments passed all 33 pytest cases. The six quick studies produced identical values in all fields across 1,299 repeat records. The formal run used Python 3.12.14.

- Exhaustive inverse checks and nearest-neighbor Gray distances for BPSK, QPSK, 16-QAM and 64-QAM.
- Complex Gaussian moments, flat-channel power, deterministic seeds, no-noise recovery and finite-noise comparisons with statistical tolerances.
- Direct Gaussian rectangle integration at 41 symbol SNRs for each alphabet. The largest absolute difference from the tail implementation was $1.11\times10^{-16}$.
- Unitary transform energy, independent data-tone noise, zero and sufficient prefixes, four FFT sizes, and tone-specific expected error probabilities.
- Stationary channel observations with delayed feedback, no-transmission behavior and shared randomness.
- Bounded API inputs, numerical payloads, HTTP health and exclusion of local documents from the served routes.

The full study audit counted 4,330 repeat records and checked aggregated errors, zero-event limits for study 1, noiseless prefix recovery and the paired efficiency contrast. A separate AI algorithm review checked the theoretical integration, OFDM prediction and adaptation assumptions. It highlighted extra statistical knowledge supplied to Histogram, and the distinction between pooled counts and repeat-mean BER. Both are documented.

## Browser and document checks

A headless Google Chrome session exercised the production build on loopback with Playwright. Tests included the five workspaces, two languages, inputs and limits, parameter reset, baseline comparison, chart zoom and expansion, before/after equalization, CSV and PNG downloads, six saved figures and KaTeX rendering. A deliberately malformed test response exercised progress, error reporting and recovery. The final run recorded no browser console errors, warnings or uncaught exceptions.

Checked CSS viewports were 1366 × 768, 1920 × 1080, 1440 × 950, 1093 × 615 and 390 × 844. The fourth approximates a 125% desktop zoom by reducing the CSS viewport. It does not reproduce OS scaling. The [screenshots](../screenshots) include full-page captures extending below the fold. Visual revisions expanded chart drawing space and preserved equal I/Q axis scales. The production JS bundle is about 1.12 MB before compression, above the Vite advisory threshold. Browser resources ship locally.

The Word layout engine exported two ten-page PDFs. The English report contains 32 native equations, the Chinese guide contains 30. All pages were visually reviewed. The Word archives and rendered font lists were checked for unwanted Japanese typefaces. The Chinese guide uses Microsoft YaHei and Cambria Math.

## Browser release · 14 December 2026

The [static version](Browser.md) passed a separate 33-case comparison with the original API. In local Chrome tests, the Pages build ran at a project subpath without Python API requests. Checks covered desktop and mobile sizing, parameter changes, plots, bilingual navigation, downloads and all six archived studies. The desktop application also passed its browser regression suite. The browser and desktop builds now load the theory library on demand.

## Scope

The tests do not establish RF hardware accuracy or cross-browser equivalence. This is an offline educational simulator. The initial release was local. The browser version and repository are published separately. There is no project license or independent human replication claim.
