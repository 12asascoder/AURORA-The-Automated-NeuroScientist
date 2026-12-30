"""Local API for AURORA. Runs the same trained models as the website; needs no API keys."""
from __future__ import annotations

import asyncio
from typing import Any

import socketio
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse

from aurora_backend import store
from aurora_backend.agents import analyse
from aurora_backend.edf import read_edf
from aurora_backend.engine import BUNDLE, get_model
from aurora_backend.report import focus, markdown, use_cases

MAX_BYTES = 200 * 1024 * 1024
ORIGINS = ["http://localhost:3000", "http://127.0.0.1:3000"]
SAMPLES = BUNDLE.parent / "samples"

api = FastAPI(title="AURORA", description="Decode brain states from EEG recordings and test hypotheses about them.")
api.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_methods=["*"], allow_headers=["*"])
sio = socketio.AsyncServer(async_mode="asgi", cors_allowed_origins=ORIGINS)
app = socketio.ASGIApp(sio, other_asgi_app=api)  # live updates at /socket.io


def _find(experiment_id: str, use_case: str = "full") -> dict[str, Any]:
    found = store.get(experiment_id)
    if not found:
        raise HTTPException(404, "Experiment not found.")
    try:
        return focus(found, use_case)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


async def _create(name: str, source: str, data: bytes) -> dict[str, Any]:
    try:
        result = await run_in_threadpool(lambda: analyse(read_edf(data), get_model()))
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    return await run_in_threadpool(store.add, name, source, result)


@api.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@api.get("/model")
def model() -> dict[str, Any]:
    """What the models can decode and how they scored on people they never saw."""
    spec = get_model().spec
    return {"states": spec["states"], "channels": spec["channels"], "metrics": spec["metrics"]}


@api.get("/use-cases")
def questions() -> list[dict[str, Any]]:
    """Questions you can ask; pass the id as ?use_case= when reading an experiment or its report."""
    return use_cases()


@api.get("/samples")
def samples() -> list[str]:
    return sorted(p.stem for p in SAMPLES.glob("*.edf"))


@api.post("/experiments", status_code=201)
async def create(file: UploadFile = File(...), name: str = Form("")) -> dict[str, Any]:
    """Analyse an EDF recording."""
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "The file is larger than 200 MB.")
    return await _create(name.strip() or file.filename or "Recording", file.filename or "upload", data)


@api.post("/samples/{sample}/analyse", status_code=201)
async def analyse_sample(sample: str) -> dict[str, Any]:
    if sample not in samples():
        raise HTTPException(404, "Sample not found.")
    return await _create(f"Volunteer {sample}", "PhysioNet eegmmidb", (SAMPLES / f"{sample}.edf").read_bytes())


@api.get("/experiments")
def experiments() -> list[dict[str, Any]]:
    return store.summaries()


@api.get("/experiments/{experiment_id}")
def experiment(experiment_id: str, use_case: str = "full") -> dict[str, Any]:
    return _find(experiment_id, use_case)


@api.get("/experiments/{experiment_id}/report", response_class=PlainTextResponse)
def report(experiment_id: str, use_case: str = "full") -> str:
    return markdown(_find(experiment_id, use_case))


@api.delete("/experiments/{experiment_id}", status_code=204)
def delete(experiment_id: str) -> None:
    if not store.remove(experiment_id):
        raise HTTPException(404, "Experiment not found.")


@sio.event
async def replay(sid: str, data: dict[str, Any]) -> dict[str, Any]:
    """Stream a finished experiment as 'state' events. data: {experiment_id, speed}."""
    found = await run_in_threadpool(store.get, str((data or {}).get("experiment_id", "")))
    if not found:
        return {"error": "Experiment not found."}
    speed = min(max(float(data.get("speed", 1)), 0.25), 100)
    sio.start_background_task(_stream, sid, found["analysis"], speed)
    return {"windows": len(found["analysis"]["t"])}


async def _stream(sid: str, a: dict[str, Any], speed: float) -> None:
    for i, t in enumerate(a["t"]):
        if not sio.manager.is_connected(sid, "/"):
            return
        await sio.emit("state", {"t": t, "state": get_model().states[a["state"][i]], "p": a["p"][i], "xyz": a["xyz"][i]}, to=sid)
        await asyncio.sleep(0.5 / speed)
    await sio.emit("finished", {}, to=sid)
