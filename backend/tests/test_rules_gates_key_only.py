"""CR-05: key-only gate mode (pure rule tests, no database).

``GateContext.key_only`` = only the key deliverables due at the gate, plus the fixed gate checks (SG0 tier,
approval chain, failed evals at AtD, AtO extras, closure reasons), block a gate. Every other open item
shows as a gap / warning. With ``key_only`` False nothing changes (tests/test_rules_gates.py).
"""

from __future__ import annotations

from app.rules.gates import (
    ConditionFact,
    ConditionInput,
    FailedEval,
    GateContext,
    GateItemFact,
    carried_items,
    evaluate_verdict,
    key_counts,
    validate_decision,
    validate_stage_review,
)


def item(item_id: str, lens: str = "Business", status: str = "In progress", due: str = "SG3", **kw):
    return GateItemFact(item_id=item_id, lens=lens, due_gate=due, status=status, **kw)


def key(item_id: str, due: str, status: str = "Not started", **kw):
    return item(
        item_id, "Business", status, due, key_deliverable=True, title=f"Title {item_id}", **kw
    )


def ctx(gate: str, items=(), **kw) -> GateContext:
    gate_type = {"SG4_ATD": "decision", "SG6_ATO": "decision", "CLOSURE": "closure"}.get(
        gate, "stage_review"
    )
    kw.setdefault("key_only", True)
    return GateContext(gate=gate, gate_type=gate_type, items=list(items), **kw)


def cond(item_id: str, due: str = "SG4_ATD", owner: str | None = "U01", text: str = "do it"):
    return ConditionInput(item_id, owner, due, text)


# --- stage reviews: SG0, SG2, SG3, SG5_HYPERCARE --------------------------------------------------


def test_other_open_items_do_not_block_proceed_at_any_stage_review():
    for gate in ("SG0", "SG2", "SG3", "SG5_HYPERCARE"):
        c = ctx(
            gate,
            [
                key("K", gate, "Complete"),
                item("B", due=gate),
                item("T", "Technical", "Gap", due=gate, gap_severity="Critical"),
                item("C", "Compliance", "Non-compliant", due=gate),
            ],
        )
        assert validate_stage_review(c, "Proceed", []).allowed, gate


def test_missing_key_deliverable_blocks_proceed_and_proceed_with_conditions():
    for gate in ("SG0", "SG2", "SG3", "SG5_HYPERCARE"):
        c = ctx(gate, [key("K", gate), item("B", due=gate)])
        for outcome, conds in (
            ("Proceed", []),
            ("Proceed with conditions", [cond("B", "SG4_ATD")]),
        ):
            res = validate_stage_review(c, outcome, conds)
            assert not res.allowed, (gate, outcome)
            assert "Key deliverable missing: Title K" in res.reasons


def test_key_deliverable_covered_by_condition_or_exception_still_blocks():
    c = ctx(
        "SG2",
        [
            key("K1", "SG2", covered_by_condition=True),
            key("K2", "SG2", under_approved_exception=True),
        ],
    )
    res = validate_stage_review(c, "Proceed", [])
    assert not res.allowed and len(res.reasons) == 2


def test_key_deliverable_from_an_earlier_gate_follows_the_normal_rules_and_does_not_block():
    c = ctx("SG3", [key("K", "SG2")])
    assert validate_stage_review(c, "Proceed", []).allowed
    assert evaluate_verdict(c).verdict == "Ready"


def test_key_deliverable_due_later_is_out_of_scope():
    c = ctx("SG2", [key("K", "SG3")])
    assert validate_stage_review(c, "Proceed", []).allowed
    assert key_counts(c) == (0, 0)


def test_sg0_tier_confirmation_still_blocks_for_ai_flavours_only():
    c = ctx("SG0", [key("K", "SG0", "Complete")], ai_flavour=True, tier_confirmed=False)
    res = validate_stage_review(c, "Proceed", [])
    assert not res.allowed and "Tier must be confirmed by IRM before SG0 can proceed" in res.reasons
    assert evaluate_verdict(c).verdict == "Not ready"
    ok = ctx("SG0", [key("K", "SG0", "Complete")], ai_flavour=False, tier_confirmed=False)
    assert validate_stage_review(ok, "Proceed", []).allowed


def test_hold_is_always_allowed():
    c = ctx("SG2", [key("K", "SG2")])
    assert validate_stage_review(c, "Hold", []).allowed


def test_proceed_with_conditions_needs_at_least_one_condition():
    c = ctx("SG3", [key("K", "SG3", "Complete"), item("B")])
    res = validate_stage_review(c, "Proceed with conditions", [])
    assert not res.allowed and res.reasons == ["No condition added - use Proceed"]


def test_conditions_are_optional_per_item_but_one_is_enough():
    c = ctx("SG3", [key("K", "SG3", "Complete"), item("B1"), item("B2"), item("B3")])
    res = validate_stage_review(c, "Proceed with conditions", [cond("B1")])
    assert res.allowed, res.reasons
    assert not any("without a condition" in r for r in res.reasons)


def test_proceed_with_a_condition_is_refused_use_the_conditions_outcome():
    c = ctx("SG3", [key("K", "SG3", "Complete"), item("B")])
    res = validate_stage_review(c, "Proceed", [cond("B")])
    assert (
        not res.allowed
        and "Conditions can only be added with 'Proceed with conditions'" in res.reasons
    )


def test_every_supplied_condition_is_still_validated_at_a_stage_review():
    c = ctx(
        "SG3",
        [
            key("K", "SG3", "Complete"),
            item("B"),
            item("DONE", status="Complete"),
            item("COV", covered_by_condition=True),
            item("C", "Compliance", "Non-compliant"),
        ],
    )

    def reasons(*conditions):
        return validate_stage_review(c, "Proceed with conditions", list(conditions)).reasons

    assert any("item is not open or already covered" in r for r in reasons(cond("DONE")))
    assert any("item is not open or already covered" in r for r in reasons(cond("COV")))
    assert any("unknown item" in r for r in reasons(cond("NOPE")))
    assert any("Compliance items cannot be conditioned" in r for r in reasons(cond("C")))
    assert any("needs an owner" in r for r in reasons(cond("B", owner=None)))
    assert any("needs a text" in r for r in reasons(cond("B", text=" ")))
    assert any("due gate must be after SG3" in r for r in reasons(cond("B", due="SG3")))
    assert any("More than one condition for B" in r for r in reasons(cond("B"), cond("B")))


def test_condition_for_item_due_after_the_gate_is_rejected():
    c = ctx("SG2", [key("K", "SG2", "Complete"), item("LATER", due="SG4_ATD")])
    res = validate_stage_review(c, "Proceed with conditions", [cond("LATER", "SG6_ATO")])
    assert not res.allowed and any("not open or already covered" in r for r in res.reasons)


# --- decision gates: SG4_ATD, SG6_ATO ----------------------------------------------------------------


def test_approve_ignores_other_open_critical_and_compliance_items():
    c = ctx(
        "SG4_ATD",
        [
            key("K", "SG4_ATD", "Complete"),
            item("B", due="SG4_ATD"),
            item("T", "Technical", "Gap", due="SG4_ATD", gap_severity="Critical"),
            item("C", "Compliance", "Non-compliant", due="SG4_ATD"),
        ],
        chain_status="Approved",
    )
    assert validate_decision(c, "Approve", []).allowed
    assert evaluate_verdict(c).verdict == "Ready"


def test_approve_still_needs_the_chain_approved():
    for status, text in ((None, "not been requested"), ("Pending", "not approved yet")):
        c = ctx("SG4_ATD", [key("K", "SG4_ATD", "Complete")], chain_status=status)
        res = validate_decision(c, "Approve", [])
        assert not res.allowed and any(text in r for r in res.reasons)
    c = ctx("SG4_ATD", [key("K", "SG4_ATD", "Complete")], chain_status="Rejected")
    assert not validate_decision(c, "Approve", []).allowed


def test_approve_blocked_by_missing_key_deliverable():
    c = ctx("SG4_ATD", [key("K", "SG4_ATD")], chain_status="Approved")
    res = validate_decision(c, "Approve", [])
    assert not res.allowed and "Key deliverable missing: Title K" in res.reasons


def test_failed_eval_at_atd_blocks_for_ai_flavours_and_is_a_blocking_item():
    evals = [FailedEval("EV1", "Hallucination rate", "3.1%", "<= 2%")]
    c = ctx(
        "SG4_ATD",
        [key("K", "SG4_ATD", "Complete")],
        chain_status="Approved",
        ai_flavour=True,
        failed_evals=evals,
    )
    res = validate_decision(c, "Approve", [])
    assert not res.allowed
    assert "Eval metric below target: Hallucination rate 3.1% vs <= 2%" in res.reasons
    verdict = evaluate_verdict(c)
    assert verdict.verdict == "Not ready"
    assert [b.item_id for b in verdict.blocking] == ["EV1"]
    # a non-AI flavour ignores the evals
    plain = ctx(
        "SG4_ATD", [key("K", "SG4_ATD", "Complete")], chain_status="Approved", failed_evals=evals
    )
    assert validate_decision(plain, "Approve", []).allowed


def test_approve_with_conditions_needs_a_condition_and_validates_it():
    items = [
        key("K", "SG4_ATD", "Complete"),
        item("B", due="SG4_ATD"),
        item("CRIT", "Technical", "Gap", due="SG4_ATD", gap_severity="Critical"),
        item("C", "Compliance", "Non-compliant", due="SG4_ATD"),
    ]
    c = ctx("SG4_ATD", items, chain_status="Approved")
    res = validate_decision(c, "Approve with conditions", [])
    assert res.reasons == ["No condition added - use Approve"]
    ok = validate_decision(c, "Approve with conditions", [cond("B", "SG5_HYPERCARE")])
    assert ok.allowed, ok.reasons
    crit = validate_decision(c, "Approve with conditions", [cond("CRIT", "SG5_HYPERCARE")])
    assert not crit.allowed and any(
        "gap cannot be covered by a condition" in r for r in crit.reasons
    )
    comp = validate_decision(c, "Approve with conditions", [cond("C", "SG5_HYPERCARE")])
    assert not comp.allowed and any("cannot be conditioned" in r for r in comp.reasons)
    late = validate_decision(c, "Approve with conditions", [cond("B", "SG4_ATD")])
    assert not late.allowed and any("due gate must be after SG4" in r for r in late.reasons)
    assert not validate_decision(c, "Approve", [cond("B", "SG5_HYPERCARE")]).allowed


def test_return_is_always_allowed():
    c = ctx("SG4_ATD", [key("K", "SG4_ATD")])
    assert validate_decision(c, "Return", []).allowed


def test_ato_extras_still_block_and_other_items_do_not():
    c = ctx(
        "SG6_ATO",
        [
            key("K", "SG6_ATO", "Complete"),
            item("B", due="SG6_ATO"),
            item("C", "Compliance", "Gap", due="SG2"),
        ],
        chain_status="Approved",
        open_p1_p2=2,
        tracker_in_place=False,
        atd_conditions_open=1,
        ocet_approved=False,
        support_model_agreed=False,
    )
    res = validate_decision(c, "Approve", [])
    assert not res.allowed
    assert "2 open P1/P2 defect(s) in hypercare" in res.reasons
    assert "Hypercare defect tracker is not in place" in res.reasons
    assert "1 AtD condition(s) are still open" in res.reasons
    assert "OCET is not approved" in res.reasons
    assert "Support model is not agreed" in res.reasons
    assert len(res.reasons) == 5
    verdict = evaluate_verdict(c)
    assert verdict.verdict == "Not ready" and len(verdict.hard_reasons) == 5
    clean = ctx(
        "SG6_ATO",
        [key("K", "SG6_ATO", "Complete"), item("B", due="SG6_ATO")],
        chain_status="Approved",
    )
    assert validate_decision(clean, "Approve", []).allowed


# --- closure ---------------------------------------------------------------------------------------


def test_close_ignores_open_non_key_items_but_not_the_closure_reasons():
    c = ctx("CLOSURE", [item("B", due="SG4_ATD"), item("C", "Compliance", "Gap", due="SG2")])
    assert validate_decision(c, "Close", []).allowed
    assert evaluate_verdict(c).verdict == "Ready"
    bad = ctx(
        "CLOSURE",
        [item("B", due="SG4_ATD")],
        open_conditions_due=["CON-001"],
        open_actions=2,
        open_defects=1,
    )
    res = validate_decision(bad, "Close", [])
    assert not res.allowed and len(res.reasons) == 3
    assert evaluate_verdict(bad).verdict == "Not ready"


def test_close_blocked_by_key_deliverable_due_at_closure_and_refuses_conditions():
    c = ctx("CLOSURE", [key("K", "CLOSURE")])
    assert "Key deliverable missing: Title K" in validate_decision(c, "Close", []).reasons
    done = ctx("CLOSURE", [key("K", "CLOSURE", "Complete")])
    res = validate_decision(done, "Close", [cond("K", "CLOSURE")])
    assert not res.allowed and "Conditions are not allowed at closure" in res.reasons
    assert validate_decision(done, "Return", []).allowed


# --- verdict, warnings, blocking list ---------------------------------------------------------------


def test_verdict_is_ready_not_ready_with_conditions_and_warns_about_other_items():
    c = ctx("SG3", [key("K", "SG3", "Complete"), item("B"), item("T", "Technical", "Gap")])
    verdict = evaluate_verdict(c)
    assert verdict.verdict == "Ready"
    assert verdict.blocking == [] and verdict.key_missing == []
    assert any("2 other open item(s) due by SG3 are not done" in w for w in verdict.warnings)
    assert any("do not block" in w for w in verdict.warnings)


def test_no_warning_when_nothing_else_is_open():
    verdict = evaluate_verdict(ctx("SG3", [key("K", "SG3", "Complete")]))
    assert verdict.verdict == "Ready" and verdict.warnings == []


def test_covered_items_are_not_counted_in_the_warning():
    c = ctx("SG3", [key("K", "SG3", "Complete"), item("B", covered_by_condition=True)])
    assert evaluate_verdict(c).warnings == []


def test_blocking_list_is_the_missing_key_deliverables_only():
    c = ctx(
        "SG2",
        [
            key("K1", "SG2"),
            key("K2", "SG2", "Complete"),
            item("B", due="SG2"),
            item("C", "Compliance", "Gap", due="SG2", gap_severity="Critical"),
        ],
    )
    verdict = evaluate_verdict(c)
    assert verdict.verdict == "Not ready"
    assert [b.item_id for b in verdict.blocking] == ["K1"]
    assert [b.item_id for b in verdict.key_missing] == ["K1"]
    assert verdict.blocking[0].reason == "Key deliverable missing: Title K1"
    # the other hard reasons exclude nothing here: the key item is the only hard reason
    assert verdict.hard_reasons == ["Key deliverable missing: Title K1"]
    # critical gaps are still listed for display
    assert [b.item_id for b in verdict.critical_gaps] == ["C"]


def test_pending_exception_warning_is_kept():
    c = ctx(
        "SG2",
        [
            key("K", "SG2", "Complete"),
            item(
                "X",
                "Compliance",
                "Non-compliant",
                due="SG2",
                under_pending_exception=True,
                exception_ref="EX-01",
            ),
        ],
    )
    verdict = evaluate_verdict(c)
    assert verdict.verdict == "Ready"
    assert "Exception EX-01 for X is pending approval" in verdict.warnings


def test_key_only_false_keeps_the_full_rules():
    items = [key("K", "SG3", "Complete"), item("B")]
    full = ctx("SG3", items, key_only=False)
    assert evaluate_verdict(full).verdict == "Ready with conditions"
    assert not validate_stage_review(full, "Proceed", []).allowed
    assert GateContext(gate="SG3", gate_type="stage_review", items=items).key_only is False


# --- key counts ---------------------------------------------------------------------------------------


def test_key_counts_use_the_key_items_due_at_the_gate():
    c = ctx(
        "SG0",
        [
            key("K1", "SG0"),
            key("K2", "SG0", "Complete"),
            key("EARLIER", "SG0", "Complete"),
            key("LATER", "SG2"),
            item("B", due="SG0"),
        ],
    )
    assert key_counts(c) == (3, 2)
    assert key_counts(ctx("SG6_ATO", [])) == (0, 0)


def test_key_counts_skip_compliance_items_at_sg3():
    c = ctx("SG3", [GateItemFact("K", "Compliance", "SG3", "Not started", key_deliverable=True)])
    assert key_counts(c) == (0, 0)


# --- carried items: one row per item (CR-05) -------------------------------------------------------------


def cfact(cid: str, item_id: str, set_at: str, due: str, status: str, text: str = "t"):
    return ConditionFact(cid, item_id, set_at, due, "U01", text, status)


def test_carried_items_one_row_per_item_preferring_the_open_condition():
    conds = [
        cfact("CON-001", "FW-002", "SG0", "SG2", "Closed"),
        cfact("CON-002", "FW-002", "SG2", "SG3", "Closed"),
        cfact("CON-003", "FW-002", "SG3", "SG4_ATD", "Open"),
        cfact("CON-004", "FW-002", "SG4_ATD", "SG5_HYPERCARE", "Closed"),
    ]
    rows = carried_items(conds, {"FW-002": False}, "SG6_ATO")
    assert [(r.item_id, r.condition_id) for r in rows] == [("FW-002", "CON-003")]


def test_carried_items_without_an_open_condition_use_the_latest_one():
    conds = [
        cfact("CON-009", "FW-002", "SG0", "SG2", "Closed"),
        cfact("CON-002", "FW-002", "SG2", "SG3", "Closed"),
        cfact("CON-003", "FW-002", "SG2", "SG4_ATD", "Closed"),
    ]
    rows = carried_items(conds, {"FW-002": False}, "SG6_ATO")
    assert [r.condition_id for r in rows] == ["CON-003"]  # later set-at gate, then higher id
    same_gate = [
        cfact("CON-002", "FW-002", "SG2", "SG3", "Closed"),
        cfact("CON-007", "FW-002", "SG2", "SG4_ATD", "Closed"),
    ]
    assert carried_items(same_gate, {"FW-002": False}, "SG6_ATO")[0].condition_id == "CON-007"
    # ids are compared by number, not as text: CON-1000 is later than CON-999
    past_999 = [
        cfact("CON-999", "FW-002", "SG2", "SG3", "Closed"),
        cfact("CON-1000", "FW-002", "SG2", "SG4_ATD", "Closed"),
    ]
    assert carried_items(past_999, {"FW-002": False}, "SG6_ATO")[0].condition_id == "CON-1000"


def test_carried_items_keep_filters_and_order():
    conds = [
        cfact("CON-001", "B", "SG0", "SG4_ATD", "Open"),
        cfact("CON-002", "A", "SG0", "SG4_ATD", "Open"),
        cfact("CON-003", "C", "SG0", "SG2", "Open"),
        cfact("CON-004", "DONE", "SG0", "SG2", "Closed"),
        cfact("CON-005", "SAMEGATE", "SG3", "SG4_ATD", "Open"),
        ConditionFact("CON-006", None, "SG0", "SG2", "U01", "t", "Open"),
    ]
    rows = carried_items(conds, {"DONE": True}, "SG3")
    assert [r.item_id for r in rows] == ["C", "A", "B"]
    assert carried_items([], {}, "SG3") == []
