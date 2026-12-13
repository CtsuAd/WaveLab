"""Independent Gaussian cell integrals and frequency-selective OFDM checks."""
import numpy as np
import pytest
from scipy.special import ndtr
from wavelab.modulation import MODES, alphabet, exact_ber
from wavelab.channels import impulses
from wavelab.links import ofdm
from wavelab.adaptive import trace


def reference(k: int, db: float) -> float:
    # Construct rectangles from point coordinates without using the slicer.
    points, labels, _ = alphabet(k)
    sd = np.sqrt(10**(-db/10)/2)
    mass = np.ones((len(points), len(points)))
    for coordinate in (points.real, points.imag):
        levels, dest = np.unique(coordinate, return_inverse=True)
        edges = np.r_[-np.inf, (levels[1:]+levels[:-1])/2, np.inf]
        cdf = ndtr((edges[None, :]-coordinate[:, None])/sd)
        mass *= np.diff(cdf, axis=1)[:, dest]
    distances = np.mean(labels[None, :, :] != labels[:, None, :], axis=2)
    return np.sum(mass * distances) / len(points)


@pytest.mark.parametrize("k", MODES)
def test_rectangle_integration(k):
    db = np.arange(-10, 31)
    direct = np.array([reference(k, v) for v in db])
    np.testing.assert_allclose(direct, exact_ber(db, k), atol=5e-16, rtol=0)


def test_ofdm_analytic_reference():
    link = ofdm(4, 24, 1000, 929, cp=12)
    gain = np.fft.fft(impulses("Multipath"), 64)[link.carriers]
    risk = exact_ber(24 + 20*np.log10(abs(gain)), 4).mean()
    assert abs(link.metrics()["ber"] - risk) < 5*np.sqrt(risk*(1-risk)/len(link.bits))


def test_consistent_observations():
    h, truth, observed = trace(51, 400, 18, 2, 0)
    delayed_h, delayed_truth, delayed = trace(51, 400, 18, 2, 6)
    np.testing.assert_array_equal(h, delayed_h)
    np.testing.assert_array_equal(truth, delayed_truth)
    np.testing.assert_array_equal(observed[:-6], delayed[6:])
