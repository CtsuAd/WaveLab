import asyncio
import httpx
import pytest
from backend.app import app

def request(method, path, **kwargs):
    async def send():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),
                                     base_url="http://testserver") as client:
            return await client.request(method, path, **kwargs)
    return asyncio.run(send())


@pytest.mark.parametrize("params", [
    {"n":128}, {"channel":"Rician", "n":32, "k":1}, {"lab":"ofdm","n":64,"channel":"Multipath"},
    {"lab":"adaptive","channel":"Rayleigh","n":50,"delay":2},
])
def test_api(params):
    response = request('POST', "/api/run", json=params)
    assert response.status_code == 200
    d = response.json()
    assert d["metrics"]["errors"] <= d["metrics"]["bits"]
    if "trace" in d:
        assert len(d["policies"]) == 7
    else:
        assert len(d["spectrum"]) == 1024
        assert len(d["sent"]) == len(d["decoded"])


@pytest.mark.parametrize("bad", [{"db":38}, {"lab":"adaptive"}, {"lab":"ofdm","n":50,"cp":90},
                                  {"n":-1}, {"lab":"ofdm"}, {"channel":"Multipath"}, {"unknown":0}])
def test_limits(bad):
    assert request('POST', "/api/run", json=bad).status_code == 422


def test_only_public_content():
    assert request('GET', "/api/health").status_code == 200
    assert request('GET', "/private_materials/README.md").status_code == 404
    assert request('GET', "/PROJECT_BRIEF.md").status_code == 404
