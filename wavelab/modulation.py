"""Uncoded binary-reflected Gray labeling, MSB-first I then Q."""
from functools import lru_cache
import numpy as np
from scipy.special import ndtr

MODES = {1: "BPSK", 2: "QPSK", 4: "16-QAM", 6: "64-QAM"}


@lru_cache
def alphabet(k: int) -> tuple[np.ndarray, np.ndarray, float]:
    if k not in MODES:
        raise ValueError("Select 1, 2, 4 or 6 bits per symbol")
    side = 2 if k == 1 else 2 ** (k // 2)
    scale = 1.0 if k == 1 else np.sqrt(2 * (side**2 - 1) / 3)
    index = np.arange(side)
    gray = index ^ (index >> 1)
    levels = (2 * index - side + 1) / scale
    levels = levels[np.argsort(gray)]
    table = levels.astype(complex) if k == 1 else (levels[:, None] + 1j * levels).ravel()
    labels = ((np.arange(2**k)[:, None] >> np.arange(k-1, -1, -1)) & 1).astype('u1')
    table.flags.writeable = labels.flags.writeable = False
    return table, labels, scale


def generate(rng: np.random.Generator, n: int, k: int) -> np.ndarray:
    return rng.integers(0, 2, (n, k), dtype=np.uint8)


def map_bits(bits: np.ndarray) -> np.ndarray:
    k = bits.shape[-1]
    return alphabet(k)[0][bits @ (1 << np.arange(k - 1, -1, -1))]


def decide(z: np.ndarray, k: int) -> np.ndarray:
    _, labels, scale = alphabet(k)
    side = 2 if k == 1 else 2 ** (k // 2)

    def slice_axis(x: np.ndarray) -> np.ndarray:
        i = np.clip(np.floor((x * scale + side) / 2), 0, side - 1).astype(int)
        return i ^ (i >> 1)

    word = slice_axis(z.real)
    if k > 1:
        word = word * side + slice_axis(z.imag)
    return labels[word]


@lru_cache
def _weights(side: int) -> np.ndarray:
    # Each crossed decision boundary changes the Hamming loss. Summing
    # signed increments against tail probabilities avoids 1 - Phi(x).
    gray = [i ^ (i >> 1) for i in range(side)]
    w = np.zeros(side - 1)
    for i, source in enumerate(gray):
        last = 0
        for d in range(1, side - i):
            cost = (source ^ gray[i + d]).bit_count()
            w[d - 1] += cost - last
            last = cost
    return 2 * w / (side * np.log2(side))


def exact_ber(es_db: np.ndarray | float, k: int) -> np.ndarray:
    """Exact coherent AWGN bit risk vs Es/N0 for this Gray labeling."""
    a = np.sqrt(2 * 10 ** (np.asarray(es_db, float) / 10)) / alphabet(k)[2]
    w = _weights(2 if k == 1 else 2 ** (k // 2))
    return ndtr(-a[..., None] * np.arange(1, 2 * len(w), 2)) @ w


def es_from_eb(eb_db: float, k: int, cp_ratio: float = 0) -> float:
    """Eb counts CP energy. Es denotes energy on one data carrier."""
    return eb_db + 10 * np.log10(k / (1 + cp_ratio))
