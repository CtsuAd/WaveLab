"""Compare browser simulation arrays against the original Python API (Node 24)."""
import os
os.environ["OPENBLAS_NUM_THREADS"] = "1"
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from backend.app import Params, run  # noqa: E402


def cases():
    yield Params()
    for j, k in enumerate((1, 2, 4, 6)):
        for channel in ("AWGN", "Rayleigh", "Rician"):
            yield Params(k=k, channel=channel, k_db=3, seed=[0, 89, 777, 2147483647][j],
                         n=[32, 97, 1027, 5000][j], db=[-5, 6.5, 14, 30][j])
    yield Params(lab="ofdm", n=400, channel="Multipath")
    for fft, k in zip((32, 64, 128, 256), (1, 2, 4, 6)):
        for cp, channel in [(0,"Multipath"), (12,"Multipath"), (fft,"AWGN")]:
            yield Params(lab="ofdm", fft=fft, k=k, cp=cp, n=67, channel=channel, seed=158, db=24)
    for mean, target, sigma, delay, n in [
        (18,.001,0,0,1600), (18,.001,0,1,1600), (18,.001,2,3,1600), (14,.01,.5,1,101),
        (22,.01,3,6,200), (-5,.001,0,0,32), (35,.001,6,16,5000)
    ]:
        yield Params(lab="adaptive", channel="Rayleigh", n=n, target=target,
                     sigma=sigma, delay=delay, db=mean)


def compare(a, b, key, maxima):
    if isinstance(a, dict):
        assert a.keys() == b.keys(), (key, a.keys() ^ b.keys())
        for field in a:
            if field != "elapsed":
                compare(a[field], b[field], field, maxima)
    elif isinstance(a, list) and a and isinstance(a[0],dict):
        assert len(a) == len(b)
        for left,right in zip(a,b):
            compare(left,right,key,maxima)
    elif a is None or isinstance(a,(str,int)):
        assert a == b, (key,a,b)
    else:
        # The local API rounds previews, while the Web Worker retains full precision.
        tolerance = {"wave":5.1e-7, "received":5.1e-7, "raw":5.1e-7, "ideal":5.1e-7,
                     "cloud":5.1e-7, "errors":5.1e-6, "gain":5.1e-6, "papr":5.1e-6,
                     "actual":5.1e-7, "observed":5.1e-7, "spectrum":1e-6}.get(key,1e-11)
        x, y = np.asarray(a, float), np.asarray(b, float)
        assert x.shape == y.shape, key
        np.testing.assert_allclose(x,y,rtol=1e-11,atol=tolerance,err_msg=key,equal_nan=True)
        error = float(np.nanmax(abs(x-y)))
        maxima[key] = max(maxima.get(key,0),error)


def main():
    configs = list(cases())
    with TemporaryDirectory() as temp:
        # Use an odd bit count first to exercise the next packed random word.
        path = Path(temp)/"draws.bin"
        js = """
import {Random} from './src/simulation/random.ts'
import {writeFileSync} from 'node:fs'
const rng = new Random(777)
rng.bits(2671)
writeFileSync(process.argv[1],rng.normals(1000000))
"""
        subprocess.run(["node","--input-type=module","-e",js,str(path)],cwd=ROOT/"frontend",check=True)
        rng = np.random.default_rng(777)
        rng.integers(0,2,2671,dtype=np.uint8)
        delta = abs(np.fromfile(path)-rng.normal(size=1_000_000)).max()
        assert delta < 1e-12
        print(f"1,000,000 paired normal draws, max difference {delta:.3g}")
    js = """
import {simulate} from './src/simulation/run.ts'
import {readFileSync} from 'node:fs'
for (const config of JSON.parse(readFileSync(0,'utf8'))) console.log(JSON.stringify(simulate(config)))
"""
    batch = subprocess.run(["node","--input-type=module","-e",js],
                           input=json.dumps([c.model_dump() for c in configs]),text=True,
                           stdout=subprocess.PIPE,cwd=ROOT/"frontend",check=True)
    maxima = {}
    for i, (config,line) in enumerate(zip(configs,batch.stdout.splitlines(),strict=True),1):
        try:
            compare(run(config),json.loads(line),"run",maxima)
        except AssertionError:
            print(f"Case {i} failed: {config}")
            raise
    print(f"{len(configs)} browser / Python pairs passed. Counts, choices and nulls agree.")
    print("Largest differences", {k:maxima[k] for k in ["ber","evm","spectrum","thresholds","outage"]})


if __name__ == "__main__":
    main()
