"""CR-05: key-only gate mode through the API.

The test seed pins "only key deliverables block a gate" to FALSE (tests/conftest.py); the tests here switch it
ON the way the Admin screen does (PUT /admin/thresholds) and then walk a brand-new Normal transition from
SG0 to Closure by uploading evidence for the key deliverables only, never adding a condition.
"""

from __future__ import annotations

import io
import json
from pathlib import Path

from sqlalchemy import select

from app.domain import cfg, cfg_defaults
from app.models import OptionItem
from app.rules.constants import DONE_STATUSES, done_status_for
from app.services.mock.ai_evidence import validate_evidence

API = "/api/v1"
CONTENT = b"%PDF-1.4 signed evidence" + b" " * 160  # >= 100 bytes: the mock rejects tiny files
ROLE_USER = {"OLM": "U12", "IRM": "U14", "PLANNER": "U13", "ARCHITECT": "U11", "OR_FOCAL": "U01"}
GATES = ["SG0", "SG2", "SG3", "SG4_ATD", "SG5_HYPERCARE", "SG6_ATO"]


# --- helpers ------------------------------------------------------------------------------------------


def _set_key_only(client, headers, value: bool) -> None:
    got = client.get(f"{API}/admin/thresholds", headers=headers("U16"))
    assert got.status_code == 200, got.text
    doc = got.json()["thresholds"]
    doc["gates"] = {"only_key_deliverables_block": value}
    res = client.put(f"{API}/admin/thresholds", json={"thresholds": doc}, headers=headers("U16"))
    assert res.status_code == 200, res.text
    assert res.json()["thresholds"]["gates"]["only_key_deliverables_block"] is value


def _readiness(client, headers, tid, gate=None, user="U01"):
    params = {"gate": gate} if gate else {}
    res = client.get(f"{API}/transitions/{tid}/readiness", params=params, headers=headers(user))
    assert res.status_code == 200, res.text
    return res.json()


def _new_transition(client, headers) -> str:
    body = {
        "name": "Key-only walk",
        "project_type": "Normal",
        "portfolio": "GCC",
        "region": "Global",
        "market": "Multi-market",
        "audience": "Internal department",
        "write_actions": "No",
        "sensitive_data": "No",
        "or_focal_user_id": "U01",
        "pm_user_id": "U10",
        "architect_user_id": "U11",
        "olm_user_id": "U12",
        "irm_user_id": "U14",
    }
    res = client.post(f"{API}/transitions", json=body, headers=headers("U01"))
    assert res.status_code == 201, res.text
    tid = res.json()["id"]
    launch = client.post(f"{API}/transitions/{tid}/launch-assessment", headers=headers("U01"))
    assert launch.status_code == 200, launch.text
    return tid


def _items(client, headers, tid) -> dict[str, dict]:
    res = client.get(
        f"{API}/transitions/{tid}/items", params={"all_gates": True}, headers=headers("U01")
    )
    assert res.status_code == 200, res.text
    return {r["item_id"]: r for r in res.json()["items"]}


def _keys_due(client, headers, tid, gate) -> list[dict]:
    return [
        r
        for r in _items(client, headers, tid).values()
        if r["key_deliverable"] and r["gate"] == gate and r["applicability"] == "Applies"
    ]


def _upload(client, headers, tid, row, user="U10"):
    first_keyword = row["keywords"].split(",")[0].strip()
    title = f"{first_keyword} - signed"
    res = client.post(
        f"{API}/transitions/{tid}/evidence",
        data={"title": title, "type": "Document", "item_id": row["item_id"]},
        files={"file": ("signed evidence.pdf", CONTENT, "application/pdf")},
        headers=headers(user),
    )
    assert res.status_code == 201, res.text
    assert res.json()["status"] == "Accepted", res.json()


def _complete(client, headers, tid, row):
    """Evidence first, then the permitted human marks the item done (IRM for Compliance)."""
    _upload(client, headers, tid, row)
    lens = row["lens"]
    body: dict = {"status": done_status_for(lens)}
    user = "U01"
    if lens == "Compliance":
        user = "U14"
        body["design_effectiveness"] = "Yes"
    res = client.patch(f"{API}/items/{row['id']}", json=body, headers=headers(user))
    assert res.status_code == 200, f"{row['item_id']}: {res.text}"


def _ocet_approved(client, headers, db, tid):
    assert client.post(f"{API}/transitions/{tid}/ocet", headers=headers("U01")).status_code == 201
    body = client.get(f"{API}/transitions/{tid}/ocet", headers=headers("U01")).json()
    saving = db.scalars(select(OptionItem).where(OptionItem.list_key == "ocet_categories")).all()
    cto = next(o.value for o in saving if (o.meta or {}).get("is_saving"))
    cost = next(o.value for o in saving if not (o.meta or {}).get("is_saving"))
    lines = [
        {"category": cost, "description": "Hosting", "base_amount": 12000, "growth_pct": 0},
        {"category": cto, "description": "Retired tool", "base_amount": 2000, "growth_pct": 0},
    ]
    vid = body["version"]["id"]
    res = client.put(
        f"{API}/ocet/versions/{vid}/lines",
        json={"lines": lines, "deleted_line_ids": []},
        headers=headers("U01"),
    )
    assert res.status_code == 200, res.text
    sub = client.post(f"{API}/ocet/versions/{vid}/submit", headers=headers("U01"))
    assert sub.status_code == 200, sub.text
    rid = sub.json()["approval"]["request_id"]
    for step, role in enumerate(("PLANNER", "OLM"), start=1):
        res = client.post(
            f"{API}/approvals/{rid}/steps/{step}/approve", json={}, headers=headers(ROLE_USER[role])
        )
        assert res.status_code == 200, res.text


def _support_model_agreed(client, headers, tid):
    files = [("files", ("walk.txt", io.BytesIO(b"SFTP and SSO"), "text/plain"))]
    res = client.post(
        f"{API}/transitions/{tid}/support-model/inputs", files=files, headers=headers("U01")
    )
    assert res.status_code == 200, res.text
    res = client.post(f"{API}/transitions/{tid}/support-model/generate", headers=headers("U01"))
    assert res.status_code == 200, res.text
    sid = res.json()["support_model"]["id"]
    review = client.post(f"{API}/support-models/{sid}/send-for-review", headers=headers("U01"))
    assert review.status_code == 200, review.text
    rid = review.json()["approval"]["request_id"]
    for step, role in enumerate(("ARCHITECT", "OLM"), start=1):
        res = client.post(
            f"{API}/approvals/{rid}/steps/{step}/approve", json={}, headers=headers(ROLE_USER[role])
        )
        assert res.status_code == 200, res.text


def _finish_keys(client, headers, db, tid, gate):
    for row in _keys_due(client, headers, tid, gate):
        if row["linked_module"] == "OCET":
            _ocet_approved(client, headers, db, tid)
        elif row["linked_module"] == "SUPPORT_MODEL":
            _support_model_agreed(client, headers, tid)
        else:
            _complete(client, headers, tid, row)
    after = _keys_due(client, headers, tid, gate)
    assert all(r["status"] in DONE_STATUSES for r in after), [
        (r["item_id"], r["status"]) for r in after
    ]


def _decide(client, headers, tid, gate, body, user="U01"):
    stage = gate in ("SG0", "SG2", "SG3", "SG5_HYPERCARE")
    path = "review" if stage else "decision"
    return client.post(
        f"{API}/transitions/{tid}/gates/{gate}/{path}", json=body, headers=headers(user)
    )


def _approve_chain(client, headers, tid, gate):
    req = client.post(
        f"{API}/transitions/{tid}/gates/{gate}/request-approval", json={}, headers=headers("U01")
    )
    assert req.status_code == 200, req.text
    chain = req.json()
    for s in chain["steps"]:
        res = client.post(
            f"{API}/approvals/{chain['request_id']}/steps/{s['step']}/approve",
            json={},
            headers=headers(ROLE_USER[s["role"]]),
        )
        assert res.status_code == 200, res.text


# --- the setting itself ----------------------------------------------------------------------------------


def test_shipped_seed_and_code_default_have_key_only_on():
    shipped = Path(__file__).resolve().parents[2] / "seed" / "config.json"
    doc = json.loads(shipped.read_text(encoding="utf-8"))
    assert doc["settings"]["cfg.thresholds"]["gates"]["only_key_deliverables_block"] is True
    assert cfg_defaults.DEFAULT_THRESHOLDS["gates"]["only_key_deliverables_block"] is True


def test_suite_seed_pins_the_old_mode_and_the_admin_api_switches_it(
    client, headers, db, fresh_seed
):
    assert cfg.only_key_deliverables_block(db) is False
    assert _readiness(client, headers, "TR-0001")["key_only_mode"] is False
    _set_key_only(client, headers, True)
    db.expire_all()
    assert cfg.only_key_deliverables_block(db) is True
    assert _readiness(client, headers, "TR-0001")["key_only_mode"] is True
    _set_key_only(client, headers, False)
    assert _readiness(client, headers, "TR-0001")["key_only_mode"] is False


def test_the_setting_must_be_a_boolean(client, headers, fresh_seed):
    doc = client.get(f"{API}/admin/thresholds", headers=headers("U16")).json()["thresholds"]
    doc["gates"] = {"only_key_deliverables_block": "yes"}
    res = client.put(f"{API}/admin/thresholds", json={"thresholds": doc}, headers=headers("U16"))
    assert res.status_code == 422


def test_changing_the_setting_writes_an_audit_event(client, headers, db, fresh_seed):
    from app.models import AuditEvent

    _set_key_only(client, headers, True)
    db.expire_all()
    event = db.scalars(
        select(AuditEvent)
        .where(AuditEvent.entity == "config:thresholds")
        .order_by(AuditEvent.id.desc())
    ).first()
    assert event is not None and event.actor_type == "Human"


# --- readiness key counts ---------------------------------------------------------------------------------


def test_key_counts_on_a_seeded_transition(client, headers, db, fresh_seed):
    # TR-0001 sits at AtD: the count is the key deliverables due there (FW-008, FW-035, ...)
    data = _readiness(client, headers, "TR-0001")
    due = _keys_due(client, headers, "TR-0001", "SG4_ATD")
    assert data["gate"] == "SG4_ATD"
    assert {"FW-008", "FW-035"} <= {r["item_id"] for r in due}
    done = [r for r in due if r["status"] in DONE_STATUSES]
    assert data["key_total"] == len(due) and data["key_done"] == len(done)
    assert data["key_total"] - data["key_done"] == len(data["key_missing"])
    assert [i["item_id"] for i in data["key_missing"]][:2] == ["FW-008", "FW-035"]
    # TR-0003 (SG3): FW-017 and FW-021 are due there
    before = _readiness(client, headers, "TR-0003")
    assert before["key_total"] == 2 and before["key_done"] == 0
    for row in _keys_due(client, headers, "TR-0003", "SG3")[:1]:
        from app.models import TransitionItem

        item = db.get(TransitionItem, row["id"])
        item.status = "Complete"
        db.commit()
    after = _readiness(client, headers, "TR-0003")
    assert after["key_total"] == 2 and after["key_done"] == 1


def test_new_key_deliverables_at_hypercare_and_ato(client, headers, fresh_seed):
    items = _items(client, headers, "TR-0014")
    for item_id, gate in (("FW-060", "SG5_HYPERCARE"), ("FW-070", "SG6_ATO")):
        row = items[item_id]
        assert row["key_deliverable"] and row["requires_evidence"] and row["gate"] == gate
        assert row["keywords"]
    # TR-0014 (at hypercare) now shows FW-060 as a missing key deliverable
    data = _readiness(client, headers, "TR-0014")
    assert data["gate"] == "SG5_HYPERCARE"
    assert "FW-060" in [i["item_id"] for i in data["key_missing"]]


def test_the_new_key_keywords_accept_sensible_titles():
    def check(item_id, title, keywords, text):
        return validate_evidence(
            item_id, title, keywords, "", "Document", text, "evidence.pdf", 5000, None, None
        )["verdict"]

    kw60 = "hypercare issue tracker, issue tracker, defect tracker, defect log, hypercare exit criteria, exit criteria"
    kw70 = "IRM sign-off, IRM approval, final sign-off, stage gate approvals, AtO sign-off"
    t60 = "Hypercare Exit Criteria/ATD success criteria (non-negotiables)"
    t70 = "Stage gate Approvals (SG2, SG4/ATD, ATC, ATO, support model and OCET sign offs)"
    assert check("FW-060", t60, kw60, "Hypercare issue tracker") == "valid"
    assert check("FW-060", t60, kw60, "Hypercare issue tracker - signed") == "valid"
    assert check("FW-070", t70, kw70, "IRM final sign-off") == "valid"
    assert check("FW-070", t70, kw70, "IRM sign-off") == "valid"


# --- carried items through the API: one row per item ----------------------------------------------------


def test_carried_items_list_one_row_per_item(client, headers, db, fresh_seed):
    from app.models import Condition, TransitionItem

    tid = "TR-0003"
    item = db.scalars(
        select(TransitionItem).where(
            TransitionItem.transition_id == tid, TransitionItem.playbook_item_id == "S3-019"
        )
    ).first()
    if item is None:
        item = db.scalars(select(TransitionItem).where(TransitionItem.transition_id == tid)).first()
    base = db.scalars(select(Condition)).first()
    assert base is not None
    for n, (gate, due, status) in enumerate(
        (("SG0", "SG2", "Closed"), ("SG2", "SG3", "Closed"), ("SG2", "SG4_ATD", "Open")), start=1
    ):
        db.add(
            Condition(
                id=f"CON-9{n:02d}",
                transition_id=tid,
                transition_item_id=item.id,
                set_at_gate=gate,
                due_gate=due,
                owner_user_id="U01",
                text=f"again {n}",
                status=status,
                created_at=base.created_at,
            )
        )
    item.status = "In progress"
    db.commit()
    data = _readiness(client, headers, tid, gate="SG3")
    rows = [c for c in data["carried_items"] if c["item_id"] == item.playbook_item_id]
    assert len(rows) == 1 and rows[0]["condition_id"] == "CON-903"
    assert len({c["item_id"] for c in data["carried_items"]}) == len(data["carried_items"])


# --- the walk ----------------------------------------------------------------------------------------------


def test_key_only_walk_from_sg0_to_closure_with_evidence_for_key_deliverables_only(
    client, headers, db, fresh_seed
):
    _set_key_only(client, headers, True)
    tid = _new_transition(client, headers)
    warned = 0

    for gate in GATES:
        keys = _keys_due(client, headers, tid, gate)
        assert keys, f"no key deliverable is due at {gate}"
        stage = gate in ("SG0", "SG2", "SG3", "SG5_HYPERCARE")
        positive = "Proceed" if stage else "Approve"

        # before: the gate is refused because the key deliverable is a gap
        before = _readiness(client, headers, tid, gate)
        assert before["key_only_mode"] is True
        assert before["verdict"] == "Not ready"
        assert before["key_total"] == len(keys) and before["key_done"] == 0
        assert {i["item_id"] for i in before["key_missing"]} == {r["item_id"] for r in keys}
        # only the key deliverables (and fixed checks) are blockers
        blocking = {i["item_id"] for g in before["blocking"] for i in g["items"]}
        assert blocking == {r["item_id"] for r in keys}
        refused = _decide(client, headers, tid, gate, {"outcome": positive, "decision": positive})
        assert refused.status_code == 409, refused.text
        assert any(r.startswith("Key deliverable missing: ") for r in refused.json()["reasons"])
        if not stage:
            assert before["can_request_approval"] is False

        # fill the key deliverables only
        _finish_keys(client, headers, db, tid, gate)

        after = _readiness(client, headers, tid, gate)
        assert after["verdict"] == "Ready", (gate, after["warnings"], after["blocking"])
        assert after["key_total"] == len(keys) and after["key_done"] == len(keys)
        assert after["key_missing"] == []
        if any("other open item(s)" in w for w in after["warnings"]):
            warned += 1

        if stage:
            res = _decide(client, headers, tid, gate, {"outcome": "Proceed"})
        else:
            assert after["can_request_approval"] is True
            _approve_chain(client, headers, tid, gate)
            if gate == "SG6_ATO":
                pass
            res = _decide(client, headers, tid, gate, {"decision": "Approve"})
        assert res.status_code == 200, f"{gate}: {res.text}"
        assert res.json()["conditions_created"] == []

        if gate == "SG5_HYPERCARE":
            # the AtO "tracker in place" check the legal way: confirm there are no defects
            res = client.post(
                f"{API}/transitions/{tid}/defects/confirm-none",
                json={"confirmed": True},
                headers=headers("U01"),
            )
            assert res.status_code == 200, res.text

    assert warned >= 3  # the other open items showed as a warning at most gates
    assert (
        client.get(f"{API}/transitions/{tid}", headers=headers()).json()["current_gate"]
        == "CLOSURE"
    )

    closure = _readiness(client, headers, tid, "CLOSURE")
    assert closure["verdict"] == "Ready"
    res = _decide(client, headers, tid, "CLOSURE", {"decision": "Close"})
    assert res.status_code == 200, res.text
    assert res.json()["transition_closed"] is True
    detail = client.get(f"{API}/transitions/{tid}", headers=headers()).json()
    assert detail["status"] == "Closed"


def test_key_only_mode_other_fixed_checks_still_block(client, headers, db, fresh_seed):
    """The AtO extras and the approval chain are not relaxed: no chain, no Approve."""
    _set_key_only(client, headers, True)
    tid = _new_transition(client, headers)
    for gate in ("SG0", "SG2", "SG3"):
        _finish_keys(client, headers, db, tid, gate)
        assert _decide(client, headers, tid, gate, {"outcome": "Proceed"}).status_code == 200
    _finish_keys(client, headers, db, tid, "SG4_ATD")
    early = _decide(client, headers, tid, "SG4_ATD", {"decision": "Approve"})
    assert early.status_code == 409
    assert "Approval has not been requested yet" in early.json()["reasons"]
    # "Approve with conditions" without any condition is refused
    none = _decide(client, headers, tid, "SG4_ATD", {"decision": "Approve with conditions"})
    assert none.status_code == 409
    assert "No condition added - use Approve" in none.json()["reasons"]


def test_readiness_lists_the_other_gate_checks(client, headers, fresh_seed):
    """CR-05: rule checks other than key deliverables (here the AtO extras) are listed by the
    readiness API, so the Gates tab can show why a gate is not ready when every key deliverable is
    done; key deliverables stay in key_missing only."""
    for mode in (False, True):
        _set_key_only(client, headers, mode)
        ato = _readiness(client, headers, "TR-0011")  # seeded at SG6 (AtO)
        assert ato["verdict"] == "Not ready"
        assert "OCET is not approved" in ato["other_checks"]
        assert not any(c.startswith("Key deliverable missing") for c in ato["other_checks"])
    flagship = _readiness(client, headers, "TR-0001")  # AtD: only key deliverables + evals block
    assert flagship["other_checks"] == []


def test_a_thresholds_save_without_the_gate_rule_keeps_it(client, headers, fresh_seed):
    """Review fix: an older client that PUTs the thresholds without 'gates' must not switch the gate
    rule back on (the test seed has it OFF)."""
    got = client.get(f"{API}/admin/thresholds", headers=headers("U16")).json()["thresholds"]
    assert got["gates"]["only_key_deliverables_block"] is False
    old_doc = {k: v for k, v in got.items() if k != "gates"}
    res = client.put(
        f"{API}/admin/thresholds", json={"thresholds": old_doc}, headers=headers("U16")
    )
    assert res.status_code == 200, res.text
    assert res.json()["thresholds"]["gates"]["only_key_deliverables_block"] is False
