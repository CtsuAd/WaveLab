"""Local HTTP boundary. Arrays sent to the dashboard are bounded previews."""
import os
os.environ["OPENBLAS_NUM_THREADS"] = "1"
from pathlib import Path
from time import perf_counter
from typing import Literal
import numpy as np
from scipy.signal import welch
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from pydantic import BaseModel, Field, ConfigDict, model_validator
from wavelab.adaptive import evaluate, thresholds
from wavelab.modulation import alphabet, es_from_eb, exact_ber
from wavelab.links import single, ofdm, Link

ROOT = Path(__file__).resolve().parents[1]
app = FastAPI(title="WaveLab", docs_url=None, redoc_url=None)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"])


class Params(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    lab: Literal["signal", "ofdm", "adaptive"] = "signal"
    k: Literal[1, 2, 4, 6] = 4
    db: float = Field(18, ge=-5, le=35)
    channel: Literal["AWGN", "Rayleigh", "Rician", "Multipath"] = "AWGN"
    n: int = Field(32000, ge=32, le=200000)
    seed: int = Field(42, ge=0, le=2147483647)
    k_db: float = Field(6, ge=-10, le=30)
    fft: Literal[32, 64, 128, 256] = 64
    cp: int = Field(16, ge=0, le=256)
    target: Literal[.01, .001] = .001
    sigma: float = Field(0, ge=0, le=6)
    delay: int = Field(0, ge=0, le=16)

    @model_validator(mode="after")
    def safety(self) -> "Params":
        if self.lab == "ofdm":
            if self.cp > self.fft or self.n > 2000 or self.channel not in ("AWGN", "Multipath"):
                raise ValueError("Use up to 2,000 blocks, CP no longer than FFT and AWGN or Multipath.")
        if self.lab == "adaptive" and (self.n > 5000 or self.channel != "Rayleigh"):
            raise ValueError("Select Rayleigh and at most 5,000 slots.")
        if self.lab == "signal" and self.channel == "Multipath":
            raise ValueError("Multipath requires OFDM.")
        return self


def iq(x: np.ndarray) -> list:
    return np.column_stack([x.real, x.imag]).round(6).tolist()


def waveform(link: Link, multi: bool) -> dict:
    if multi:
        tx, rx, fs = link.wave, link.received, 1
    else:
        # Visualization only. Reconstruct complex symbols with a 10-symbol
        # raised-cosine pulse. No oversampled noise is added to this display.
        fs = 8
        t = np.arange(-40, 41) / fs
        beta = .35
        pulse = np.sinc(t)*np.cos(np.pi*beta*t)/(1-(2*beta*t)**2)

        def shape(z):
            x = np.zeros(len(z)*fs, complex)
            x[::fs] = z
            return np.convolve(x, pulse, mode="same")
        tx, rx = shape(link.tx), shape(link.raw)
    spec = []
    for x in [tx, rx]:
        f, p = welch(x, fs=fs*1e6, nperseg=min(1024, x.size), nfft=1024,
                     detrend=False, return_onesided=False, scaling="density")
        spec.append(10*np.log10(np.maximum(np.fft.fftshift(p), 1e-18)))
    spectrum = np.column_stack([np.fft.fftshift(f)/1e6, *spec])
    return dict(fs=fs, wave=iq(tx[:256]), received=iq(rx[:256]), spectrum=spectrum.round(7).tolist())


def preview(link: Link, c: Params) -> dict:
    multi = c.lab == "ofdm"
    m = link.metrics()
    ratio = c.cp/c.fft if multi else 0
    m.update(eb_db=c.db-10*np.log10(c.k/(1+ratio)),
             snr_db=c.db+10*np.log10(len(link.carriers)/c.fft if multi else 1))
    data = dict(metrics=m, ideal=iq(alphabet(c.k)[0]), cloud=iq(link.equal[:3500]),
                raw=iq(link.raw[:3500]), sent=link.bits.ravel()[:64].tolist(),
                decoded=link.decoded.ravel()[:64].tolist(),
                errors=np.round(abs(link.equal[:256]-link.tx[:256]), 5).tolist(),
                **waveform(link, multi))
    gain = np.fft.fftshift(link.h) if multi else link.h[:256]
    data["gain"] = np.round(20*np.log10(np.maximum(abs(gain), 1e-10)), 5).tolist()
    if multi:
        data.update(papr=link.papr.round(5).tolist(), active=link.carriers.tolist())
        m["papr"] = float(link.papr.mean())
    else:
        # Independent seeded sweep. The point metrics above always refer to the requested Es/N0.
        counts, edges = np.histogram(abs(link.equal-link.tx), bins=32)
        data["histogram"] = np.column_stack([(edges[1:]+edges[:-1])/2, counts]).tolist()
        sweep = []
        for i, eb in enumerate(range(-2, 19, 2)):
            es = es_from_eb(eb, c.k)
            r = single(c.k, es, c.n, c.seed+i+1, c.channel, c.k_db).metrics()
            sweep.append([eb, r["ber"], float(exact_ber(es, c.k)) if c.channel == "AWGN" else None,
                          -np.expm1(np.log(.05)/c.n) if not r["errors"] else None])
        data["sweep"] = sweep
    return data


@app.get("/api/health")
def health() -> dict:
    return {"status": "ready"}


@app.post("/api/run")
def run(c: Params) -> dict:
    start = perf_counter()
    if c.lab == "adaptive":
        rows, history = evaluate(c.seed, c.n, 64, c.db, c.target, c.sigma, c.delay)
        data = dict(metrics=rows[5], policies=rows, thresholds=thresholds(c.target).tolist(),
                    trace={key: x.round(6).tolist() for key, x in history.items()})
    else:
        args = (c.k, c.db, c.n, c.seed, c.channel)
        link = ofdm(*args, c.fft, c.cp) if c.lab == "ofdm" else single(*args, c.k_db)
        data = preview(link, c)
    return dict(**data, params=c.model_dump(), elapsed=round((perf_counter()-start)*1000, 1))


app.mount("/results", StaticFiles(directory=ROOT/"results"), name="results")
if (ROOT/"frontend/dist").exists():
    app.mount("/", StaticFiles(directory=ROOT/"frontend/dist", html=True), name="client")
