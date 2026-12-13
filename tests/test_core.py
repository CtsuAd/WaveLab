import numpy as np
import pytest
from scipy.special import erfc
from wavelab.modulation import MODES, alphabet, decide, es_from_eb, exact_ber, map_bits
from wavelab.channels import flat, gaussian, impulses
from wavelab.links import single, ofdm
from wavelab.adaptive import evaluate, thresholds, trace


@pytest.mark.parametrize("k", MODES)
def test_constellation(k):
    points, bits, _ = alphabet(k)
    np.testing.assert_array_equal(map_bits(bits), points)
    np.testing.assert_array_equal(decide(points, k), bits)
    assert np.mean(abs(points)**2) == pytest.approx(1)
    d = abs(points[:, None] - points)
    r, c = np.where(np.isclose(d, np.min(d[d > 0])))
    assert np.all((bits[r] != bits[c]).sum(axis=1) == 1)
    assert single(k, np.inf, 500, 7, "Rayleigh").metrics()["errors"] == 0


@pytest.mark.parametrize("k", MODES)
def test_theory(k):
    es = es_from_eb(4, k)
    p = exact_ber(es, k)
    if k in (1, 2):
        assert p == pytest.approx(.5 * erfc(10**.2))
    result = single(k, es, 150000, 990).metrics()
    # Allow perfect within-symbol bit correlation as a variance upper bound.
    assert abs(result['ber'] - p) < 5 * np.sqrt(p * (1-p) / 150000)
    assert result["ber"] <= result["ser"] <= k*result["ber"] + 1e-12
    assert exact_ber(-150, k) == pytest.approx(.5, abs=1e-6)


def test_power():
    rng = np.random.default_rng(831)
    noise = gaussian(rng, 200000, 2)
    for x in (noise.real, noise.imag):
        assert abs(x.mean()) < .012
        assert abs(x.var() - 1) < .015
    assert abs(np.mean(noise.real * noise.imag)) < .01
    for channel in ("Rayleigh", "Rician"):
        h = flat(rng, 150000, channel, 6)
        assert abs(np.mean(abs(h)**2) - 1) < .015
        assert abs(h.mean() - (0 if channel == "Rayleigh" else np.sqrt(1/(1+10**-.6)))) < .01


@pytest.mark.parametrize("fft", [32, 64, 128, 256])
def test_prefix(fft):
    link = ofdm(6, np.inf, 120, 72, fft=fft, cp=12)
    np.testing.assert_allclose(link.equal, link.tx, atol=1e-12)
    assert link.metrics()["errors"] == 0
    assert link.rate == pytest.approx(6 * len(link.carriers)/(fft+12))
    assert np.all(link.papr >= 0)
    assert ofdm(6, np.inf, 120, 72, fft=fft, cp=0).metrics()["errors"] > 0
    clean = ofdm(4, np.inf, 20, 4, "AWGN", fft, 0)
    assert np.linalg.norm(clean.tx) == pytest.approx(np.linalg.norm(clean.wave))
    assert np.linalg.norm(impulses("Multipath")) == pytest.approx(1)
    assert es_from_eb(10, 2, 1) == pytest.approx(10)


def test_ofdm_noise_energy():
    z = ofdm(2, 10, 1000, 481, "AWGN")
    assert np.mean(abs(z.equal-z.tx)**2) == pytest.approx(.1, rel=.02)


def test_seed_and_inference():
    args = (777, 500, 40, 14, .001)
    rows, a = evaluate(*args)
    again, _ = evaluate(*args)
    assert rows == again
    assert rows[5]["violation"] == 0
    assert rows[5]["efficiency"] >= rows[4]["efficiency"]
    assert np.all(np.diff(thresholds(.001)) > 0)
    np.testing.assert_allclose(trace(777, 500, 14, 0, 2)[2][2:], a["actual"][:-2])
    assert evaluate(8, 50, 4, -40, .001)[0][5]["ber"] is None
    assert np.array_equal(single(1, 4, 10, 5).raw, single(1, 4, 10, 5).raw)
