"""Audit the saved full protocol without performing new trials."""
import csv
import json
from pathlib import Path
import numpy as np
from scipy.stats import t
from .plot import read, select

root = Path(__file__).resolve().parents[1] / "results"
manifest = json.loads((root/"manifest.json").read_text())
reps = manifest["protocol"]["full"]["repeats"]
for i in range(1, 7):
    with (root/f"data/e{i}.csv").open() as f:
        rows = list(csv.DictReader(f))
    summary = read(root, i)
    assert len(rows) == reps * len(summary)
    assert sum(int(r["errors"]) for r in rows) == sum(r["errors"] for r in summary)
    assert all(0 <= int(r["errors"]) <= int(r["bits"]) for r in rows)
    print(f"E{i}  {len(rows)} raw rows, {len(summary)} conditions")

data = read(root, 1)
x = [r for r in data if r["errors"] >= 100]
n = reps * manifest["protocol"]["full"]["symbols"]
z = [abs(r["theory"]-r["ber"]) / np.sqrt(r["theory"]*(1-r["theory"])/n) for r in x]
assert max(z) < 5
assert all(r["theory"] <= r["zero_upper95"] for r in data if r["errors"] == 0)
print(f"AWGN: {len(x)}/{len(data)} cells with 100+ errors, maximum conservative deviation {max(z):.3f} SE")
assert all(r["errors"] == 0 for r in read(root, 4) if r["axis_db"] == "noiseless" and r["cp"] >= 12)
with (root/"data/e5.csv").open() as f:
    pairs = [r for r in csv.DictReader(f) if r["axis_db"] == "18" and r["target"] == "0.001"]
    def paired(name):
        return {int(r["seed"]):float(r["efficiency"]) for r in pairs if r["policy"] == name}
    a, b = paired("Exact"), paired("Grid")
    assert a.keys() == b.keys() and len(a) == reps
    diff = np.array([a[k]-b[k] for k in a])
    print(f"Exact minus Grid, paired 95%: {diff.mean():.5f} +/- {t.ppf(.975,reps-1)*diff.std(ddof=1)/np.sqrt(reps):.5f}")
