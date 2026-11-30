"""One gate naming everywhere: GATE_SHORT equals seed/reference.json, aliases resolve (C3)."""

import json
from pathlib import Path

from app.rules.constants import GATE_SHORT, gate_aliases

SEED = Path(__file__).resolve().parents[2] / "seed" / "reference.json"


def test_gate_short_matches_seed():
    gates = json.loads(SEED.read_text(encoding="utf-8"))["gates"]
    assert {g["code"]: g["short"] for g in gates} == GATE_SHORT
    assert GATE_SHORT["SG5_HYPERCARE"] == "SG5 (Hypercare)"
    assert GATE_SHORT["SG2"] == "SG0–SG2"


def test_gate_labels_have_no_sg_prefix():
    for g in json.loads(SEED.read_text(encoding="utf-8"))["gates"]:
        assert not g["label"].startswith("SG")


def test_gate_aliases():
    assert {"sg5", "hypercare"} <= set(gate_aliases("SG5_HYPERCARE", GATE_SHORT["SG5_HYPERCARE"]))
    assert {"sg4", "atd"} <= set(gate_aliases("SG4_ATD", GATE_SHORT["SG4_ATD"]))
    assert "ato" in gate_aliases("SG6_ATO", GATE_SHORT["SG6_ATO"])
    assert {"sg0-2", "sg0-sg2"} <= set(gate_aliases("SG2", GATE_SHORT["SG2"]))
