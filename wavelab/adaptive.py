"""Causal policies share the same bits, block gains and noise per opportunity."""
from functools import lru_cache
import numpy as np
from scipy.optimize import brentq
from scipy.signal import lfilter
from .channels import gaussian
from .modulation import MODES, decide, exact_ber, generate, map_bits

RHO = .94
TRAIN_SEED = 81439
TRAIN_PAIRS = 100_000
K = np.array([0, *MODES])


@lru_cache
def thresholds(target: float) -> np.ndarray:
    """Lowest feasible instantaneous Es/N0 for each mode."""
    return np.array([brentq(lambda db: exact_ber(db, k) - target, -20, 40) for k in MODES])


def trace(seed: int, n: int, mean_db: float, sigma: float, delay: int) -> tuple:
    # Separate random stream from training even for equal user-provided seeds.
    rng = np.random.default_rng([seed, 1])
    prefix = 16
    if not 0 <= delay <= prefix:
        raise ValueError("Feedback delay must be 0 to 16")
    innovation = gaussian(rng, n + prefix)
    innovation[1:] *= np.sqrt(1 - RHO**2)
    h = lfilter([1], [1, -RHO], innovation)
    db = mean_db + 10 * np.log10(abs(h)**2)
    sensed = db + sigma * rng.normal(size=len(h))
    return h[prefix:], db[prefix:], sensed[prefix-delay:prefix-delay+n]


def bin_index(db: np.ndarray) -> np.ndarray:
    return np.clip(np.floor(db).astype(int) + 35, 0, 90)


@lru_cache(maxsize=64)
def fit_histogram(mean_db: float, sigma: float, delay: int) -> np.ndarray:
    """Histogram regression of conditional risk on observed SNR.

    Train on independent stationary past/present pairs. No test outcomes,
    traces or future measurements enter the predictor.
    """
    rng = np.random.default_rng([TRAIN_SEED, 2])
    past = gaussian(rng, TRAIN_PAIRS)
    r = RHO ** delay
    now = r * past + np.sqrt(1 - r*r) * gaussian(rng, TRAIN_PAIRS)
    obs = mean_db + 10 * np.log10(abs(past)**2) + sigma * rng.normal(size=TRAIN_PAIRS)
    db = mean_db + 10 * np.log10(abs(now)**2)
    bins = bin_index(obs)
    counts = np.bincount(bins, minlength=91)
    risks = np.stack([np.bincount(bins, exact_ber(db, k), minlength=91)
                      for k in MODES], axis=1) / np.maximum(counts[:, None], 1)
    risks[counts < 60] = 1  # Abstain where training support is sparse.
    return risks


def policies(obs: np.ndarray, target: float, mean_db: float, sigma: float, delay: int) -> dict:
    levels = thresholds(target)
    # Coarse engineering rule rounds required SNR up to the next 3 dB.
    picks = {name: np.full(obs.size, i) for i, name in enumerate(MODES.values(), 1)}
    picks["Grid"] = np.searchsorted(3 * np.ceil(levels / 3), obs, side="right")
    picks["Exact"] = np.searchsorted(levels, obs, side="right")
    learned = fit_histogram(mean_db, sigma, delay)[bin_index(obs)]
    picks["Histogram"] = np.max((learned <= target) * np.arange(1, 5), axis=1)
    return picks


def evaluate(seed: int, n: int, width: int, mean_db: float, target: float,
             sigma: float = 0, delay: int = 0) -> tuple[list[dict], dict]:
    h, db, obs = trace(seed, n, mean_db, sigma, delay)
    picks = policies(obs, target, mean_db, sigma, delay)
    rng = np.random.default_rng([seed, 3])
    bits = generate(rng, n * width, 6)
    residual = (gaussian(rng, (n, width), 10 ** (-mean_db / 10)) / h[:, None]).ravel()
    losses = np.zeros((5, n), int)
    risks = np.zeros((5, n))
    for i, k in enumerate(MODES, 1):
        truth = bits[:, :k]
        hard = decide(map_bits(truth) + residual, k)
        losses[i] = (truth != hard).reshape(n, -1).sum(axis=1)
        risks[i] = exact_ber(db, k)
    rows = []
    for name, action in picks.items():
        sent = int(np.sum(K[action])) * width
        idx = (action, np.arange(n))
        err = int(losses[idx].sum())
        used = int(np.count_nonzero(action))
        violations = int(np.count_nonzero(risks[idx] > target))
        rows.append(dict(policy=name, errors=err, bits=sent, ber=err/sent if sent else None,
                         efficiency=sent/(n*width), effective=(sent-err)/(n*width),
                         outage=1-used/n, violation=violations/used if used else None,
                         compliant=float(np.mean(K[action] * (risks[idx] <= target))),
                         switches=float(np.mean(action[1:] != action[:-1]))))
    return rows, dict(actual=db, observed=obs, **{s: K[picks[s]] for s in ("Grid", "Exact", "Histogram")})
