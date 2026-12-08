"""CR-05 evidence: two-letter keywords, 'Validated' count on item rows, simultaneous uploads."""

from __future__ import annotations

import threading

from app.domain.evidence import new_evidence_id
from app.services.mock.ai_evidence import validate_evidence

API = "/api/v1"
T = "TR-0001"
ITEM = "S3-019"
CONTENT = b"%PDF-1.4 test content" + b" " * 120


def _check(title, file_name="x.pdf", size=200, keywords="project charter, IP, investment proposal"):
    return validate_evidence(
        item_id="FW-001",
        item_title="IP (Investment Proposal) Finalization",
        item_keywords=keywords,
        item_description="",
        evidence_type="Document",
        title=title,
        file_name=file_name,
        file_size=size,
        url=None,
        text=None,
    )


def test_two_letter_keyword_matches_as_a_whole_word():
    assert _check("IP signed", "scan1.pdf")["verdict"] == "valid"
    assert _check("Signed copy", "IP_signed.pdf")["verdict"] == "valid"
    assert _check("Signed copy", "ip-v2.pdf")["verdict"] == "valid"
    assert "IP" in _check("IP signed")["reason"]


def test_two_letter_keyword_never_matches_inside_a_word():
    assert _check("ship plan", "ship.pdf")["verdict"] == "invalid"
    assert _check("zip archive", "zip_archive.zip")["verdict"] == "invalid"


def test_two_letter_word_must_be_a_listed_keyword():
    assert _check("IP signed", "a.pdf", keywords="project charter")["verdict"] == "invalid"


def test_other_protections_still_apply():
    assert _check("signed report", "final_report.pdf")["verdict"] == "invalid"  # generic only
    assert _check("IP signed", "IP_signed.pdf", size=50)["verdict"] == "invalid"  # tiny file


def test_rejection_reason_lists_the_keywords_first():
    out = _check("Holiday photos", "beach.pdf")
    assert out["verdict"] == "invalid"
    assert (
        "Try a title or file name with: project charter, IP, investment proposal." in out["reason"]
    )


def _upload(client, headers, title="Stress test report", filename="pen test.pdf"):
    data = {"title": title, "type": "Document", "item_id": ITEM}
    files = {"file": (filename, CONTENT, "application/pdf")}
    return client.post(
        f"{API}/transitions/{T}/evidence", data=data, files=files, headers=headers("U10")
    )


def _row(client, headers):
    res = client.get(
        f"{API}/transitions/{T}/items",
        params={"all_gates": "true", "applicability": "all"},
        headers=headers("U10"),
    )
    return next(r for r in res.json()["items"] if r["item_id"] == ITEM)


def test_item_row_counts_validated_evidence(client, headers, fresh_seed):
    before = _row(client, headers)
    assert "evidence_validated" in before
    assert _upload(client, headers).json()["status"] == "Accepted"
    assert (
        _upload(client, headers, title="Holiday photos", filename="beach.pdf").json()["status"]
        == "Rejected"
    )
    after = _row(client, headers)
    assert after["evidence_count"] == before["evidence_count"] + 2
    assert after["evidence_validated"] == before["evidence_validated"] + 1


def test_simultaneous_uploads_get_distinct_ids(client, headers, fresh_seed):
    results: list = []
    barrier = threading.Barrier(6)

    def worker(n: int) -> None:
        barrier.wait()
        results.append(_upload(client, headers, title=f"Stress test report {n}"))

    threads = [threading.Thread(target=worker, args=(n,)) for n in range(6)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert [r.status_code for r in results] == [201] * 6
    ids = [r.json()["id"] for r in results]
    assert len(set(ids)) == 6


def test_id_lock_is_released_when_the_transaction_ends(db):
    first = new_evidence_id(db)
    assert new_evidence_id(db) == first  # same session: re-entrant, nothing added yet
    db.rollback()
    done: list[str] = []
    other = threading.Thread(target=lambda: done.append("ok"))
    from app.db import SessionLocal

    def grab() -> None:
        with SessionLocal() as session:
            new_evidence_id(session)
            done.append("ok")

    other = threading.Thread(target=grab)
    other.start()
    other.join(timeout=5)
    assert done == ["ok"]


def test_id_lock_can_be_released_by_another_thread(client):
    """Review fix: the request session may end on a different worker thread than the one that took the
    lock (FastAPI closes it in its thread pool after an error). The lock must still be released, or every
    later upload would hang."""
    from app.db import SessionLocal

    session = SessionLocal()
    taken = threading.Thread(target=lambda: new_evidence_id(session))
    taken.start()
    taken.join(timeout=5)
    session.close()  # ends the transaction on THIS thread, not the one that took the lock

    got: list[str] = []

    def grab() -> None:
        with SessionLocal() as other:
            new_evidence_id(other)
            got.append("ok")

    worker = threading.Thread(target=grab)
    worker.start()
    worker.join(timeout=5)
    assert got == ["ok"]


def test_id_lock_wait_is_bounded(client, monkeypatch):
    """A stuck upload never blocks the next one forever: after the timeout it gets a 409 'try again'."""
    from app.db import SessionLocal
    from app.domain import evidence as evidence_domain
    from app.errors import Conflict

    monkeypatch.setattr(evidence_domain, "_LOCK_TIMEOUT_S", 0.2)
    holder = SessionLocal()
    try:
        new_evidence_id(holder)  # holds the lock until its transaction ends
        result: list[object] = []

        def wait_for_lock() -> None:
            with SessionLocal() as other:
                try:
                    new_evidence_id(other)
                    result.append("got it")
                except Conflict as exc:
                    result.append(exc)

        worker = threading.Thread(target=wait_for_lock)
        worker.start()
        worker.join(timeout=5)
        assert len(result) == 1 and isinstance(result[0], Conflict)
    finally:
        holder.close()
