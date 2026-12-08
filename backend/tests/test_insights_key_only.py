"""CR-05 wording: in key-only mode a critical gap does not block a gate, so insights say "open"."""

from __future__ import annotations

from app.services.mock.ai import MockAIService
from app.services.mock.ai_chat import leadership_update
from tests.test_key_only_gate_walk import _set_key_only

API = "/api/v1"


def _facts(**over):
    f = {
        "id": "TR-9",
        "name": "Demo",
        "portfolio": "GCC",
        "rag": "Red",
        "gate_short": "SG4 (AtD)",
        "days": 5,
        "launched": True,
        "critical_gaps": 1,
        "key_only": True,
        "key_missing": 0,
        "lowest_lens": "Technical",
        "lowest_lens_pct": 90,
        "blocker_note": None,
        "gaps": [{"id": "X-1", "title": "Red team", "severity": "Critical", "lens": "Technical"}],
    }
    f.update(over)
    return f


def _dash(f):
    data = {
        "scope": "dashboard",
        "user": {"id": "U01", "role": "OR_FOCAL"},
        "critical_transitions": [f],
        "approvals_waiting": [],
        "overdue_actions": [],
        "low_readiness": [],
    }
    return MockAIService().insights(data)[0]["text"]


def test_key_only_dashboard_text_has_no_blocked_by():
    assert _dash(_facts()) == (
        "Demo: SG4 (AtD) in 5 days, 1 critical gap/risk open (X-1 Red team). Draft a chaser?"
    )
    text = _dash(_facts(critical_gaps=2, key_missing=1))
    assert "blocked by" not in text
    # the bracket names the critical gap, so it follows the gap phrase; key deliverables come after
    assert (
        "2 critical gaps/risks open (X-1 Red team, +1 more) and 1 key deliverable missing." in text
    )
    assert "3 key deliverables missing" in _dash(_facts(key_missing=3))


def test_off_mode_text_keeps_blocked_by():
    assert "SG4 (AtD) in 5 days, blocked by 1 critical gap/risk (X-1" in _dash(
        _facts(key_only=False)
    )


def test_key_only_api_wording(client, headers, fresh_seed):
    _set_key_only(client, headers, True)
    res = client.get(f"{API}/orion/insights", params={"scope": "dashboard"}, headers=headers("U01"))
    top = next(i for i in res.json()["insights"] if i["id"] == "TR-0001:critical-gap")
    assert "blocked by" not in top["text"]
    assert top["text"] == (
        "Mobility Knowledge Agent: SG4 (AtD) in 21 days, 1 critical gap/risk open (S45-014 "
        "Agent / Use Case has undergone red-teaming exercise) and 2 key deliverables missing. "
        "Draft a chaser?"
    )


def test_control_tower_names_missing_key_deliverables_in_key_only_mode():
    data = {"scope": "control-tower", "user": {"id": "U01"}, "top_risks": [_facts(key_missing=2)]}
    text = MockAIService().insights(data)[0]["text"]
    assert "1 critical gap/risk, 2 key deliverables missing" in text


def test_leadership_calls_stage_gates_reviews():
    row = {"name": "A", "date": "2026-12-10", "days": 3, "rag": "Green"}
    md = leadership_update(
        {
            "today": "2026-12-07",
            "decisions_next_30_days": [
                {**row, "gate_short": "SG3", "gate_type": "stage_review"},
                {**row, "gate_short": "SG4 (AtD)", "gate_type": "decision", "days": 1},
            ],
        }
    )
    assert "- SG3 review for A on 10 Dec 2026 (3 days)" in md
    assert "- SG4 (AtD) decision for A on 10 Dec 2026 (1 day)" in md
