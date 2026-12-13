"""Plot only the summaries stored next to each manifest."""
from pathlib import Path
import csv
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.ticker import PercentFormatter

PALETTE = ["#285490", "#078678", "#c25c18", "#8052ad", "#af3970", "#046ca1", "#318642"]
NAMES = ["BPSK", "QPSK", "16-QAM", "64-QAM", "Grid", "Exact", "Histogram"]


def read(out: Path, i: int) -> list[dict]:
    def parse(x):
        try:
            return float(x)
        except ValueError:
            return x if x else np.nan
    with (out / f"summaries/e{i}.csv").open() as handle:
        return [{k: parse(v) for k, v in row.items()} for row in csv.DictReader(handle)]


def select(data: list[dict], *cols: str, **conditions) -> np.ndarray:
    return np.array([[r[key] for key in cols] for r in data
                     if all(r[k] == v for k, v in conditions.items())], float).T


def render(out: Path) -> None:
    plt.rcParams.update({"font.size": 10, "axes.spines.top": False, "axes.spines.right": False,
                         "axes.labelcolor": "#193653", "axes.edgecolor": "#98aabc",
                         "legend.frameon": False, "lines.linewidth": 1.9, "lines.markersize": 5})
    dest = out/"figures"
    dest.mkdir(parents=True, exist_ok=True)
    for i in range(1, 7):
        data = read(out, i)
        fig, axes = plt.subplots(1, 2 if i >= 3 else 1, figsize=(8.6, 3.65), layout="constrained")
        a, b = np.atleast_1d(axes)[0], np.atleast_1d(axes)[-1]
        for ax in np.atleast_1d(axes):
            ax.grid(color="#e1e7ed", linewidth=.8)
            ax.set_axisbelow(True)
        if i <= 2:
            for j, name in enumerate(NAMES[:4] if i == 1 else ["AWGN", "Rayleigh", "Rician"]):
                x, p, ref, ci, upper = select(data, "axis_db", "ber", "theory", "ber_half95",
                                             "zero_upper95", **{"mode" if i == 1 else "channel": name})
                c = PALETTE[j]
                if i == 1:
                    a.semilogy(x, ref, color=c)
                mask = p > 0
                a.errorbar(x[mask], p[mask], np.vstack([np.minimum(ci[mask], p[mask]-1e-7), ci[mask]]), color=c,
                           fmt="o" if i == 1 else "o-", capsize=2, label=name)
                a.scatter(x, upper, color=c, marker="v", s=20)
            a.set(yscale="log", ylim=(1e-7, .6), xlabel=r"$E_b/N_0$ (dB)", ylabel="Bit error rate")
            a.legend(ncol=2, loc="upper right")
        elif i == 3:
            for name, c in zip(NAMES[:4], PALETTE):
                x, p, net = select(data, "axis_db", "ber", "effective", mode=name)
                a.semilogy(x[p>0], p[p>0], "o-", color=c, label=name)
                b.plot(x, net, "o-", color=c)
            a.axhline(.001, ls=":", color="#5c6670")
            a.set(ylabel="Bit error rate")
            b.set(ylabel="Correct bits / s / Hz (estimate)", ylim=(0, 6.4))
            for ax in axes:
                ax.set_xlabel(r"$E_s/N_0$ (dB)")
            a.legend(fontsize=8, ncol=2, loc="lower left")
        elif i == 4:
            for j, db in enumerate([24, "noiseless"]):
                x, p, eta = select(data, "cp", "ber", "efficiency", axis_db=db)
                a.plot(x, p*100, "o-", color=PALETTE[j], label="24 dB" if j == 0 else "No noise")
            b.plot(x, eta, "o-", color=PALETTE[2])
            for ax in axes:
                ax.set_xlabel("Cyclic prefix (samples)")
                ax.axvline(12, color="#7a899a", ls="--")
            a.set_ylabel("Bit error rate (%)")
            b.set_ylabel("Gross efficiency (bit/s/Hz)")
            a.legend()
        elif i == 5:
            for j, name in enumerate(NAMES):
                x, eta, p = select(data, "axis_db", "efficiency", "ber", target=.001, policy=name)
                sty = "--" if j < 4 else "-"
                a.plot(x, eta, sty, color=PALETTE[j], label=name, marker="." if j >= 4 else None)
                b.semilogy(x, np.where(p > 0, p, np.nan), sty, color=PALETTE[j])
            for ax in axes:
                ax.set_xlabel(r"Mean $E_s/N_0$ (dB)")
            a.set_ylabel("Gross efficiency (bit/s/Hz)")
            b.set_ylabel("Mean BER on transmitted bits")
            b.axhline(.001, color="#222222", ls=":")
            fig.legend(*a.get_legend_handles_labels(), fontsize=9, ncol=7, loc="outside upper center")
        else:
            for j, name in enumerate(NAMES[4:], 4):
                for ax, xkey, fixed in [(a, "sigma", {"delay":0}), (b, "delay", {"sigma":0})]:
                    x, p, ci = select(data, xkey, "violation", "violation_half95",
                                      target=.001, policy=name, **fixed)
                    ax.errorbar(x, p, ci, fmt="o-", capsize=2, label=name, color=PALETTE[j])
                    ax.yaxis.set_major_formatter(PercentFormatter(1, 0))
            a.set(xlabel="Estimation error SD (dB)", ylabel="Violation among active slots")
            b.set_xlabel("Feedback delay (slots)")
            a.legend(fontsize=9)
        fig.savefig(dest/f"e{i}.png", dpi=230)
        plt.close(fig)


if __name__ == "__main__":
    render(Path("results"))
