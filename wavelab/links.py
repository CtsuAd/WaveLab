"""Links use one nominal energy unit per data symbol. SNR input is Es/N0."""
from dataclasses import dataclass
import numpy as np
from .channels import flat, gaussian, impulses
from .modulation import generate, map_bits, decide


@dataclass
class Link:
    bits: np.ndarray
    tx: np.ndarray
    raw: np.ndarray
    equal: np.ndarray
    h: np.ndarray
    wave: np.ndarray
    received: np.ndarray
    rate: float
    papr: np.ndarray | None = None
    carriers: np.ndarray | None = None

    @property
    def decoded(self) -> np.ndarray:
        return decide(self.equal, self.bits.shape[-1])

    def metrics(self) -> dict:
        wrong = self.decoded != self.bits
        errors = int(wrong.sum())
        symbols = int(wrong.any(axis=1).sum())
        ber = errors / wrong.size
        # Nominal 1 MHz complex-baseband bandwidth. No FEC or retransmissions.
        return dict(errors=errors, symbol_errors=symbols, bits=wrong.size,
                    ber=ber, ser=symbols / len(wrong),
                    evm=100 * np.linalg.norm(self.equal - self.tx) / np.linalg.norm(self.tx),
                    efficiency=self.rate, effective=self.rate * (1 - ber),
                    tx_power=np.mean(abs(self.wave)**2), rx_power=np.mean(abs(self.received)**2))


def single(k: int, es_db: float, n: int, seed: int, channel: str = "AWGN",
           k_db: float = 6) -> Link:
    rng = np.random.default_rng(seed)
    bits = generate(rng, n, k)
    tx = map_bits(bits)
    h = flat(rng, n, channel, k_db)
    raw = h * tx + gaussian(rng, n, 10.0 ** (-es_db / 10))
    return Link(bits, tx, raw, raw / h, h, tx, raw, k)


def ofdm(k: int, es_db: float, n: int, seed: int, channel: str = "Multipath",
         fft: int = 64, cp: int = 16) -> Link:
    if fft not in (32, 64, 128, 256) or not 0 <= cp <= fft:
        raise ValueError("Invalid FFT size or prefix length")
    rng = np.random.default_rng(seed)
    edge = 13 * fft // 32
    active = np.r_[np.arange(-edge, 0), np.arange(1, edge + 1)]
    bits = generate(rng, n * len(active), k)
    tx = map_bits(bits)
    bins = np.zeros((n, fft), complex)
    bins[:, active] = tx.reshape(n, -1)
    useful = np.fft.ifft(bins, norm="ortho")
    papr = 10 * np.log10(np.max(abs(useful)**2, axis=1) / np.mean(abs(useful)**2, axis=1))
    wave = np.concatenate((useful[:, fft - cp:], useful), axis=1).ravel()
    taps = impulses(channel)
    # Filter the full stream so short prefixes retain inter-block interference.
    received = np.convolve(wave, taps)[:len(wave)] + gaussian(rng, wave.size, 10.0 ** (-es_db / 10))
    blocks = received.reshape(n, fft + cp)[:, cp:]
    raw = np.fft.fft(blocks, norm="ortho")[:, active]
    h = np.fft.fft(taps, fft)
    equal = raw / h[active]
    rate = k * len(active) / (fft + cp)
    return Link(bits, tx, raw.ravel(), equal.ravel(), h, wave, received, rate, papr, active)
