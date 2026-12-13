# Reading the six studies

The manifest fixes grid values, random seeds, training size, environment and wall times for simulation plus aggregation and CSV output. Plotting and imports are excluded. In each data file, repeat identifies paired runs within that study. Each summary is an unweighted mean over independent repeats. The suffix half95 gives a two-sided Student interval half-width, and n counts defined repeat values. Treat these intervals as descriptive, particularly near zero. Counts are summed. BER on transmitted bits can be undefined during full outage. A blank is never a measured zero.

| Study | Horizontal variable or design | Comparison |
| --- | --- | --- |
| 1 | $E_b/N_0$ in dB | Exact Gaussian decision-region probabilities vs simulation |
| 2 | $E_b/N_0$ in dB | QPSK with independent unit-power fading per symbol |
| 3 | $E_s/N_0$ in dB | Rate and uncoded bit reliability |
| 4 | Prefix samples at fixed per-tone energy | Static four-tap stream with and without noise |
| 5 | Mean $E_s/N_0$ in dB | Shared stationary Rayleigh traces, perfect feedback |
| 6 | dB error SD and whole-slot delay | Same decision rules with impaired feedback at 18 dB |

Fewer than 100 errors flags limited precision. In studies 1–3 a zero count gives a conservative one-sided 95% BER upper bound from the independent symbol trials, $1-0.05^{1/N_s}$. Other zero counts indicate insufficient empirical evidence for a positive error rate. No independent-bit assumption is made for burst errors. Downward triangles in figures 1–2 show upper bounds. Log plots omit zero BER. Error bars in figures 1–2 stop at the lower plot limit.

Gross efficiency is bits per nominal channel use, including silences. Effective efficiency counts individual correct bits. Compliant efficiency credits scheduled bits only in slots meeting the true conditional BER constraint. Violation is the fraction of active slots above that constraint. Outage counts silences among all slots. Switches include transitions to or from silence. See the report for assumptions and examples.
