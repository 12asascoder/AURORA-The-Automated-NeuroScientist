"""Experiments in SQLite, so they survive a restart."""
from __future__ import annotations

import json
import os
import sqlite3
import time
from contextlib import closing
from pathlib import Path
from typing import Any
from uuid import uuid4


def _connect() -> sqlite3.Connection:
    db = sqlite3.connect(Path(os.getenv("AURORA_DB", "aurora.db")), timeout=10)
    db.execute("CREATE TABLE IF NOT EXISTS experiments (id TEXT PRIMARY KEY, name TEXT, source TEXT, created REAL, agreement REAL, analysis TEXT)")
    return db


def add(name: str, source: str, analysis: dict[str, Any]) -> dict[str, Any]:
    row = (str(uuid4()), name, source, time.time(), analysis["agreement"], json.dumps(analysis))
    with closing(_connect()) as db, db:
        db.execute("INSERT INTO experiments VALUES (?,?,?,?,?,?)", row)
    return {"id": row[0], "name": name, "source": source, "created": row[3], "analysis": analysis}


def summaries() -> list[dict[str, Any]]:
    with closing(_connect()) as db:
        rows = db.execute("SELECT id, name, source, created, agreement FROM experiments ORDER BY created DESC").fetchall()
    return [dict(zip(("id", "name", "source", "created", "agreement"), r)) for r in rows]


def get(experiment_id: str) -> dict[str, Any] | None:
    with closing(_connect()) as db:
        r = db.execute("SELECT id, name, source, created, analysis FROM experiments WHERE id = ?", (experiment_id,)).fetchone()
    return r and {"id": r[0], "name": r[1], "source": r[2], "created": r[3], "analysis": json.loads(r[4])}


def remove(experiment_id: str) -> bool:
    with closing(_connect()) as db, db:
        return db.execute("DELETE FROM experiments WHERE id = ?", (experiment_id,)).rowcount > 0
