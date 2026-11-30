"""Rules A3 (evidence), A4 (dependency), A5 (key deliverable) through the items API (TR-0001)."""

from __future__ import annotations

from sqlalchemy import select

from app.models import AuditEvent, Evidence, TransitionItem

API = "/api/v1"
T = "TR-0001"


def _row(db, pid):
    db.expire_all()
    return db.scalar(
        select(TransitionItem).where(
            TransitionItem.transition_id == T, TransitionItem.playbook_item_id == pid
        )
    )


def _patch(client, headers, row_id, body, user="U01"):
    return client.patch(f"{API}/items/{row_id}", json=body, headers=headers(user))


def _reopen(db, pid, status="In progress"):
    row = _row(db, pid)
    row.status = status
    db.commit()
    return row.id


def _evidence(db, row_id, status):
    n = db.query(Evidence).count() + 900
    db.add(
        Evidence(
            id=f"EVD-{n}",
            transition_id=T,
            transition_item_id=row_id,
            title="Charter",
            type="Document",
            url="https://example.com/x",
            status=status,
        )
    )
    db.commit()


def test_a3_complete_needs_validated_evidence(client, headers, db, fresh_seed):
    rid = _reopen(db, "FW-017")
    # the flagship seed already holds validated evidence for FW-017: start from none
    db.query(Evidence).filter(Evidence.transition_item_id == rid).delete()
    db.commit()
    res = _patch(client, headers, rid, {"status": "Complete"})
    assert res.status_code == 409, res.text
    assert (
        "Evidence needed: FW-017 needs validated evidence before it can be marked Complete. "
        "Add a file or link on the Evidence tab."
    ) in res.json()["reasons"]
    _evidence(db, rid, "Submitted")  # not validated yet
    assert _patch(client, headers, rid, {"status": "Complete"}).status_code == 409
    _evidence(db, rid, "Accepted")
    assert _patch(client, headers, rid, {"status": "Complete"}).status_code == 200


def test_a3_does_not_apply_to_items_without_the_flag(client, headers, db, fresh_seed):
    row = _row(db, "FW-019")
    assert not row.playbook_item.requires_evidence
    row.status = "In progress"
    db.commit()
    assert _patch(client, headers, row.id, {"status": "Complete"}).status_code == 200


def test_a4_dependency_blocks_completion_until_prerequisite_done(client, headers, db, fresh_seed):
    first = _row(db, "FW-019")
    second = _row(db, "FW-020")
    first.status = second.status = "In progress"
    db.commit()
    res = _patch(client, headers, second.id, {"depends_on": ["FW-019"]})
    assert res.status_code == 200, res.text
    assert res.json()["depends_on"] == ["FW-019"] and res.json()["blocked_by"] == ["FW-019"]
    blocked = _patch(client, headers, second.id, {"status": "Complete"})
    assert blocked.status_code == 409
    assert any(
        r.startswith("Complete FW-019 - ") and r.endswith(" first.")
        for r in blocked.json()["reasons"]
    )
    assert _patch(client, headers, first.id, {"status": "Complete"}).status_code == 200
    assert _patch(client, headers, second.id, {"status": "Complete"}).status_code == 200
    events = db.scalars(
        select(AuditEvent).where(
            AuditEvent.entity == "TransitionItem", AuditEvent.entity_id == str(second.id)
        )
    ).all()
    assert any(e.actor_type == "Human" and "depends_on" in (e.after or {}) for e in events)


def test_a4_depends_on_validation_and_permission(client, headers, db, fresh_seed):
    a, b = _row(db, "FW-019"), _row(db, "FW-020")
    assert _patch(client, headers, a.id, {"depends_on": ["FW-019"]}).status_code == 422
    assert _patch(client, headers, a.id, {"depends_on": ["NOPE-1"]}).status_code == 422
    assert _patch(client, headers, b.id, {"depends_on": ["FW-019"]}).status_code == 200
    assert _patch(client, headers, a.id, {"depends_on": ["FW-020"]}).status_code == 422  # cycle
    # a role without manage-conditions cannot set prerequisites
    res = _patch(client, headers, b.id, {"depends_on": []}, user="U13")
    assert res.status_code in (403, 404)
    if res.status_code == 403:
        assert res.json()["detail"] == "Only the OR focal or IRM can set item dependencies"


def test_a5_key_deliverable_cannot_be_na(client, headers, db, fresh_seed):
    rid = _reopen(db, "FW-017")
    res = _patch(client, headers, rid, {"status": "N/A", "na_reason": "not needed"})
    assert res.status_code == 409
    assert (
        "FW-017 is a key deliverable and cannot be marked Not applicable." in res.json()["reasons"]
    )
    res = _patch(client, headers, rid, {"applicability": "Not applicable", "na_reason": "x"})
    assert res.status_code == 409
    bulk = client.post(
        f"{API}/items/bulk",
        json={"item_ids": [rid], "mark_na": {"reason": "x"}},
        headers=headers("U01"),
    )
    assert bulk.status_code == 200
    assert bulk.json()["updated"] == []
    assert "key deliverable" in bulk.json()["skipped"][0]["reason"]
    assert _row(db, "FW-017").status == "In progress"


def test_item_out_exposes_flags_and_keywords(client, headers, fresh_seed):
    rows = client.get(
        f"{API}/transitions/{T}/items", params={"all_gates": True}, headers=headers("U01")
    ).json()["items"]
    fw1 = next(r for r in rows if r["item_id"] == "FW-001")
    assert fw1["requires_evidence"] and fw1["key_deliverable"]
    assert "steerco" in fw1["keywords"]
    assert fw1["depends_on"] == [] and fw1["blocked_by"] == []
