"""Markdown report. Mirrors aurora_frontend/lib/aurora/report.ts; both read findings.json."""
from __future__ import annotations

import json
from functools import lru_cache
from typing import Any

from .agents import NAMES
from .engine import BUNDLE

VERDICTS = {"supported": "supported", "unclear": "unclear", "opposite": "opposite to expected",
            "insufficient": "not enough data", "measured": "measured"}


@lru_cache(maxsize=1)
def templates() -> dict[str, Any]:
    return json.loads((BUNDLE / "findings.json").read_text())


@lru_cache(maxsize=1)
def use_cases() -> list[dict[str, Any]]:
    return json.loads((BUNDLE / "usecases.json").read_text())


def focus(experiment: dict[str, Any], use_case: str) -> dict[str, Any]:
    """The same experiment with only the findings that answer one question."""
    asked = next((u for u in use_cases() if u["id"] == use_case), None)
    if not asked:
        raise ValueError(f"Unknown use case. Choose from: {', '.join(u['id'] for u in use_cases())}.")
    a = experiment["analysis"]
    return {**experiment, "use_case": use_case, "analysis": {**a, "findings": [f for f in a["findings"] if f["key"] in asked["findings"]]}}


def markdown(experiment: dict[str, Any]) -> str:
    a = experiment["analysis"]
    lines = [f"# {experiment['name']}", "", f"Source: {experiment['source']}. Research use only, not a medical device.", "",
             "## Recording", "", f"{a['seconds']:.0f} seconds, {sum(a['present'])} channels at {a['fs']:g} Hz. "
             f"Rejected channels: {', '.join(a['bad']) or 'none'}.", "", "## Decoded states", ""]
    lines += [f"- {n.capitalize()}: {a['state'].count(i) / len(a['state']):.0%}" for i, n in enumerate(NAMES.values())]
    lines += ["", "The file had no state labels to compare with." if a["agreement"] is None else
              f"Agreement with the recording's own labels: {a['agreement']:.0%} (chance is about 25%).", ""]
    lines += ["## Findings", ""] if a["findings"] else []
    for f in a["findings"]:
        t, e = templates()[f["key"]], f.get("effect", 0)
        said = t[f["verdict"]].replace("{ratio}", f"{10 ** e if f['key'] != 'peak' else 0:.2f}").replace("{hz}", f"{e:.1f}")
        if "p" in f:
            said += f" Permutation p = {f['p']}, Cohen's d = {f['d']}, windows = {f['n'][0]} and {f['n'][1]}."
        lines += [f"### {t['title']}: {VERDICTS[f['verdict']]}", "", said, "", f"Hypothesis: {t['hypothesis']}", "",
                  f"Next step: {t['next']}", "", f"Background: {t['reference']} https://doi.org/{t['doi']}", ""]
    if a["findings"] and a["grouping"] == "decoded":
        lines += ["Windows were grouped by the states AURORA decoded, from the same signal being tested, so these p-values are optimistic.", ""]
    lines += ["## What the agents did", ""] + [f"- {s['agent']}, {s['action'].lower()} ({s['ms']} ms): {s['detail']}" for s in a["log"]]
    return "\n".join(lines) + "\n"
