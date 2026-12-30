import json
import os
import tempfile

import numpy as np
import pytest

os.environ["AURORA_DB"] = os.path.join(tempfile.mkdtemp(), "test.db")

from fastapi.testclient import TestClient  # noqa: E402

from app.api import SAMPLES, api  # noqa: E402
from aurora_backend import dsp  # noqa: E402
from aurora_backend.agents import analyse, permutation_p  # noqa: E402
from aurora_backend.edf import Recording, read_edf, write_edf  # noqa: E402
from aurora_backend.engine import get_model  # noqa: E402

FILES = sorted(SAMPLES.glob("*.edf"))
client = TestClient(api)


@pytest.fixture(scope="module")
def result():
    return analyse(read_edf(FILES[0].read_bytes()), get_model())


def test_edf_round_trip():
    rec = Recording(["C3", "C4"], 100, np.arange(600, dtype=np.float32).reshape(2, 300), [(0.5, 1.0, "eyes_open")])
    back = read_edf(write_edf(rec))
    assert back.channels == rec.channels and back.fs == 100 and back.events == rec.events
    np.testing.assert_allclose(back.data, rec.data, atol=0.51)


@pytest.mark.parametrize("junk", [b"", b"hello" * 100, b"0       " + b" " * 600])
def test_bad_files_are_explained(junk):
    with pytest.raises(ValueError):
        read_edf(junk)


def test_channel_names():
    assert dsp.channel_index("Fc5.") == dsp.channel_index("EEG FC5-REF") == 0
    assert dsp.channel_index("T3") == dsp.CHANNELS.index("T7")
    assert dsp.channel_index("ECG") is None


def test_resampling_keeps_a_10_hz_wave():
    t = np.arange(2560) / 256
    y = dsp.resample(np.sin(2 * np.pi * 10 * t)[None], 256)[0]
    np.testing.assert_allclose(y[80:-80], np.sin(2 * np.pi * 10 * np.arange(len(y)) / 160)[80:-80], atol=0.01)


def test_permutation_p():
    a, b = np.arange(20.0), np.arange(20.0)
    assert permutation_p(a, b) == 1.0 and permutation_p(a, b + 100) < 0.001


def test_agents_beat_chance_on_unseen_people():
    scores = [analyse(read_edf(f.read_bytes()), get_model())["agreement"] for f in FILES]
    assert np.mean(scores) > 0.45, scores


def test_every_agent_reports(result):
    assert {s["agent"] for s in result["log"]} == {"acquisition", "manifold", "decoder", "neuroscientist"}
    assert [f["key"] for f in result["findings"]] == ["reactivity", "lateral", "desync", "peak"]


def test_noisy_channel_is_rejected():
    rec = read_edf(FILES[0].read_bytes())
    i = rec.channels.index("C3")
    rec.data[i] += np.random.default_rng(0).normal(0, rec.data[i].std() * 5, rec.data.shape[1])
    assert "C3" in analyse(rec, get_model())["bad"]


def test_19_channels_at_another_rate():
    rec = read_edf(FILES[0].read_bytes())
    keep = [rec.channels.index(c) for c in "Fp1 Fp2 F7 F3 Fz F4 F8 T7 C3 Cz C4 T8 P7 P3 Pz P4 P8 O1 O2".split()]
    n = rec.data.shape[1]
    t = np.arange(int(n * 1.6)) / 256
    data = np.stack([np.interp(t, np.arange(n) / 160, rec.data[i]) for i in keep]).astype(np.float32)
    out = analyse(Recording([rec.channels[i] for i in keep], 256, data, rec.events), get_model())
    assert sum(out["present"]) == 19 and out["agreement"] > 0.4


def test_api_round_trip():
    with FILES[0].open("rb") as f:
        made = client.post("/experiments", files={"file": ("a.edf", f)}, data={"name": "Mine"})
    assert made.status_code == 201
    eid = made.json()["id"]
    assert client.get("/experiments").json()[0]["name"] == "Mine"
    assert client.get(f"/experiments/{eid}").json()["analysis"]["agreement"] == made.json()["analysis"]["agreement"]
    assert client.get(f"/experiments/{eid}/report").text.startswith("# Mine")
    for u in client.get("/use-cases").json():
        found = client.get(f"/experiments/{eid}", params={"use_case": u["id"]}).json()["analysis"]["findings"]
        assert [f["key"] for f in found] == u["findings"]
        assert client.get(f"/experiments/{eid}/report", params={"use_case": u["id"]}).text.count("\n### ") == len(found)
    assert client.get(f"/experiments/{eid}?use_case=nope").status_code == 422
    assert client.delete(f"/experiments/{eid}").status_code == 204
    assert client.get(f"/experiments/{eid}").status_code == 404
    assert client.post("/experiments", files={"file": ("a.edf", b"nope")}).status_code == 422
    assert client.post("/samples/..%2Fx/analyse").status_code == 404


def test_browser_fixture_is_current(result):
    """The TypeScript tests compare against this file, so it must match what Python produces today."""
    path = os.path.join(os.path.dirname(__file__), "../../aurora_frontend/test/expected.json")
    keys = ("bad", "state", "leaf", "segments", "transitions", "agreement", "findings", "p", "xyz", "scalp", "quality", "topography")
    now = json.loads(json.dumps({k: result[k] for k in keys}))
    if os.getenv("UPDATE_FIXTURE"):
        with open(path, "w") as f:
            json.dump(now, f, separators=(",", ":"))
    with open(path) as f:
        saved = json.load(f)
    assert saved["state"] == now["state"] and saved["bad"] == now["bad"]
    np.testing.assert_allclose(saved["p"], now["p"], atol=0.01)
