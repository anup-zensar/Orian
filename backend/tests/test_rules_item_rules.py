"""Rules A3 (evidence), A4 (dependency), A5 (key deliverable) - pure functions."""

from app.rules import gates as g
from app.rules import item_rules as r


def test_a3_done_status_needs_validated_evidence():
    why = r.evidence_violation(
        item_id="FW-001",
        new_status="Complete",
        requires_evidence=True,
        has_validated_evidence=False,
    )
    assert why == (
        "Evidence needed: FW-001 needs validated evidence before it can be marked Complete. "
        "Add a file or link on the Evidence tab."
    )
    for status in ("Compliant", "Compliant with conditions"):
        assert r.evidence_violation(
            item_id="X", new_status=status, requires_evidence=True, has_validated_evidence=False
        )


def test_a3_not_needed_when_evidence_present_or_not_required_or_not_done():
    ok = dict(item_id="X", requires_evidence=True, has_validated_evidence=True)
    assert r.evidence_violation(new_status="Complete", **ok) is None
    assert (
        r.evidence_violation(
            item_id="X",
            new_status="Complete",
            requires_evidence=False,
            has_validated_evidence=False,
        )
        is None
    )
    for status in ("In progress", "Gap", "N/A"):
        assert (
            r.evidence_violation(
                item_id="X", new_status=status, requires_evidence=True, has_validated_evidence=False
            )
            is None
        )


def test_a4_blocked_by_lists_open_prerequisites_only():
    statuses = {"A": "In progress", "B": "Complete", "C": "N/A", "D": "Gap"}
    assert r.blocked_by(["A", "B", "C", "D", "ZZ"], statuses) == ["A", "D"]


def test_a4_dependency_wording_and_done_only():
    titles = {"A": "Design"}
    assert r.dependency_violations(new_status="Complete", blocked=["A"], titles=titles) == [
        "Complete A - Design first."
    ]
    assert r.dependency_violations(new_status="In progress", blocked=["A"], titles=titles) == []


def test_a5_key_deliverable_never_na():
    assert (
        r.key_deliverable_na_violation(item_id="FW-005", key_deliverable=True, becomes_na=True)
        == "FW-005 is a key deliverable and cannot be marked Not applicable."
    )
    assert not r.key_deliverable_na_violation(item_id="X", key_deliverable=False, becomes_na=True)
    assert not r.key_deliverable_na_violation(item_id="X", key_deliverable=True, becomes_na=False)


def test_depends_on_validation():
    graph = {"A": [], "B": ["A"], "C": ["B"]}
    assert r.validate_depends_on("C", ["A", "B"], graph) == []
    assert "cannot depend on itself" in r.validate_depends_on("A", ["A"], graph)[0]
    assert "Unknown prerequisite" in r.validate_depends_on("A", ["NOPE"], graph)[0]
    assert "circle" in r.validate_depends_on("A", ["C"], graph)[0]


def _ctx(gate, gate_type, items):
    return g.GateContext(gate=gate, gate_type=gate_type, items=items)


def _fact(item_id, due, status, **kw):
    return g.GateItemFact(
        item_id=item_id, lens="Business", due_gate=due, status=status, title=f"T {item_id}", **kw
    )


def test_a5_missing_key_deliverable_at_gate_is_hard_blocker_even_with_conditions():
    ctx = _ctx("SG2", "stage_review", [_fact("FW-005", "SG2", "In progress", key_deliverable=True)])
    verdict = g.evaluate_verdict(ctx)
    assert verdict.verdict == g.VERDICT_NOT_READY
    assert "Key deliverable missing: T FW-005" in verdict.hard_reasons
    assert [c.item_id for c in verdict.critical_gaps] == ["FW-005"]
    cond = g.ConditionInput("FW-005", "u", "SG3", "later")
    for outcome, conds in (("Proceed", []), ("Proceed with conditions", [cond])):
        res = g.validate_stage_review(ctx, outcome, conds)
        assert not res.allowed
        assert "Key deliverable missing: T FW-005" in res.reasons
    assert g.validate_stage_review(ctx, "Hold", []).allowed


def test_a5_key_deliverable_covered_by_condition_still_blocks():
    f = _fact("FW-005", "SG2", "In progress", key_deliverable=True, covered_by_condition=True)
    res = g.validate_stage_review(_ctx("SG2", "stage_review", [f]), "Proceed", [])
    assert not res.allowed and "Key deliverable missing: T FW-005" in res.reasons


def test_a5_carried_key_deliverable_keeps_todays_rules():
    carried = _fact("FW-005", "SG2", "In progress", key_deliverable=True, covered_by_condition=True)
    ctx = _ctx("SG3", "stage_review", [carried])
    assert g.evaluate_verdict(ctx).verdict == g.VERDICT_READY
    assert g.validate_stage_review(ctx, "Proceed", []).allowed


def test_a5_done_key_deliverable_does_not_block():
    ctx = _ctx("SG2", "stage_review", [_fact("FW-005", "SG2", "Complete", key_deliverable=True)])
    assert g.evaluate_verdict(ctx).verdict == g.VERDICT_READY
    assert g.validate_stage_review(ctx, "Proceed", []).allowed


def test_a5_decision_gate_blocks_approve_variants():
    ctx = g.GateContext(
        gate="SG4_ATD",
        gate_type="decision",
        items=[_fact("FW-017", "SG4_ATD", "Not started", key_deliverable=True)],
        chain_status="Approved",
    )
    for decision in ("Approve", "Approve with conditions"):
        res = g.validate_decision(ctx, decision, [])
        assert not res.allowed and "Key deliverable missing: T FW-017" in res.reasons
