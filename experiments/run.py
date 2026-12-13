"""Run from repository root with python -m experiments.run --mode full."""
import os
os.environ["OPENBLAS_NUM_THREADS"] = "1"
import argparse
import csv
import json
import platform
from importlib.metadata import version
from pathlib import Path
from time import perf_counter
from itertools import product
from collections import defaultdict
import numpy as np
from scipy.stats import t
from wavelab.modulation import MODES, exact_ber, es_from_eb
from wavelab.links import single, ofdm
from wavelab.adaptive import evaluate, thresholds, TRAIN_SEED, TRAIN_PAIRS, RHO

ROOT = Path(__file__).resolve().parents[1]
CFG = json.loads((ROOT / "configs/protocol.json").read_text())
STAT = ["ber", "ser", "efficiency", "effective", "outage", "violation", "compliant", "switches"]
KEYS = ["mode", "axis_db", "channel", "cp", "target", "sigma", "delay", "policy"]


def cases(i: int, setup: dict, seed: int):
    n = setup["symbols"]
    if i <= 3:
        channels = ["AWGN", "Rayleigh", "Rician"] if i == 2 else ["AWGN"]
        grid = CFG["es_grid_db"] if i == 3 else CFG["eb_grid_db"]
        for j, (k, db, channel) in enumerate(product([2] if i == 2 else MODES, grid, channels)):
            es = db if i == 3 else es_from_eb(db, k)
            link = single(k, es, n, seed+j, channel, CFG["rician_k_db"])
            yield dict(mode=MODES[k], axis_db=db, channel=channel, seed=seed+j,
                       theory=float(exact_ber(es, k)) if channel == "AWGN" else None, **link.metrics())
    elif i == 4:
        for db, cp in product(CFG["ofdm_es_db"], CFG["prefixes"]):
            es = np.inf if db == "noiseless" else db
            link = ofdm(4, es, setup["ofdm_blocks"], seed, "Multipath", CFG["fft"], cp)
            yield dict(mode="16-QAM", axis_db=db, channel="Multipath", cp=cp,
                       seed=seed, **link.metrics())
    else:
        conditions = (product(CFG["mean_db"], [0], [0]) if i == 5 else
                      product([CFG["robust_mean_db"]], CFG["sigma_db"], CFG["delay_slots"]))
        for mean, sigma, delay in conditions:
            for target in CFG["targets"]:
                rows, _ = evaluate(seed, setup["slots"], setup["width"], mean, target, sigma, delay)
                for row in rows:
                    yield dict(axis_db=mean, channel="Block Rayleigh", target=target, sigma=sigma,
                               delay=delay, seed=seed, **row)


def summarize(i: int, rows: list[dict], setup: dict) -> list[dict]:
    groups = defaultdict(list)
    for row in rows:
        groups[tuple((key, row[key]) for key in KEYS if key in row)].append(row)
    result = []
    for key, sample in groups.items():
        r = dict(key)
        r.update(errors=sum(x["errors"] for x in sample), bits=sum(x["bits"] for x in sample))
        r["theory"] = sample[0].get("theory")
        r["evidence"] = "no transmission" if not r["bits"] else (
            "zero observed" if not r["errors"] else "sparse" if r["errors"] < 100 else "100+ errors")
        # No errors imply no symbol errors. Upper bound on iid SER also bounds BER.
        r["zero_upper95"] = (-np.expm1(np.log(.05)/(setup["symbols"]*len(sample)))
                             if i <= 3 and not r["errors"] else None)
        for field in STAT:
            if field not in sample[0]:
                continue
            values = [x[field] for x in sample if x[field] is not None]
            count = len(values)
            r[field+"_n"] = count
            r[field] = float(np.mean(values)) if count else None
            r[field+"_half95"] = (float(t.ppf(.975, count-1) * np.std(values, ddof=1) / np.sqrt(count))
                                  if count > 1 and not (field == "ber" and not r["errors"]) else None)
        result.append(r)
    return result


def save(path: Path, rows: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def run(mode: str) -> None:
    out = ROOT / ("results" if mode == "full" else "results/quick")
    setup = CFG[mode]
    info = dict(mode=mode, protocol=CFG, python=platform.python_version(), os=platform.system(),
                packages={k: version(k) for k in ["numpy", "scipy", "matplotlib"]},
                rho=RHO, train_seed=TRAIN_SEED, train_pairs=TRAIN_PAIRS,
                thresholds={str(x): thresholds(x).tolist() for x in CFG["targets"]}, seconds={})
    for i in range(1, 7):
        start = perf_counter()
        rows = []
        for rep in range(setup["repeats"]):
            seed = CFG["seed"] + 1000000*(mode == "quick") + 10000*i + 100*rep
            rows.extend(dict(repeat=rep, **row) for row in cases(i, setup, seed))
        save(out / f"data/e{i}.csv", rows)
        save(out / f"summaries/e{i}.csv", summarize(i, rows, setup))
        elapsed = perf_counter()-start
        info["seconds"][i] = round(elapsed, 4)
        print(f"Study {i} · {len(rows)} repeat rows · {elapsed:.2f} s", flush=True)
        (out/"manifest.json").write_text(json.dumps(info, indent=2)+"\n")
    from .plot import render
    render(out)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["quick", "full"], default="quick")
    run(parser.parse_args().mode)
