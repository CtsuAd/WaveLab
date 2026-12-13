"""Unit ensemble power channels with proper complex Gaussian noise."""
import numpy as np


def gaussian(rng: np.random.Generator, shape: int | tuple, power: float = 1) -> np.ndarray:
    return np.sqrt(power / 2) * (rng.normal(size=shape) + 1j * rng.normal(size=shape))


def flat(rng: np.random.Generator, size: int, channel: str, k_db: float = 6) -> np.ndarray:
    if channel == "AWGN":
        return np.ones(size, complex)
    if channel not in ("Rayleigh", "Rician"):
        raise ValueError("Unsupported flat channel")
    ratio = 0 if channel == "Rayleigh" else 10 ** (k_db / 10)
    return (np.sqrt(ratio) + gaussian(rng, size)) / np.sqrt(1 + ratio)


def impulses(channel: str) -> np.ndarray:
    """Static causal channel. Delays in samples, powers in dB, phase in rad."""
    if channel == "AWGN":
        return np.ones(1, complex)
    if channel != "Multipath":
        raise ValueError("Choose AWGN or Multipath")
    h = np.zeros(13, complex)
    h[[0, 3, 7, 12]] = 10 ** (np.array([0, -3, -6, -9]) / 20) * np.exp(
        1j * np.array([0, .7, -1.1, 2.1]))
    return h / np.linalg.norm(h)
