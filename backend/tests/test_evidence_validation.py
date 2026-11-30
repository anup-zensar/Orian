"""Orion validates evidence (client review 2, E2): validator rules, rejection notice, re-validate."""

from __future__ import annotations

from sqlalchemy import select

from app.models import Evidence, Notification
from app.services.mock.ai_evidence import LINK_NOTE, NO_ITEM_REASON, validate_evidence

API = "/api/v1"
T = "TR-0001"
ITEM = "S3-019"


def _check(**over):
    args = {
        "item_id": "X-1",
        "item_title": "Solution Architecture Document (SAD)",
        "item_keywords": "SAD, HLD",
        "item_description": "",
        "evidence_type": "Document",
        "title": "SAD v2",
        "file_name": "sad_v2.pdf",
        "file_size": 100,
        "url": None,
        "text": None,
    }
    args.update(over)
    return validate_evidence(**args)


def test_valid_when_title_mentions_an_item_word():
    out = _check()
    assert out["verdict"] == "valid" and "SAD" in out["reason"]


def test_keyword_in_file_name_is_enough():
    out = _check(title="Architecture pack", file_name="HLD-final.docx")
    assert out["verdict"] == "valid" and "HLD" in out["reason"]


def test_no_match_is_invalid_and_names_the_keywords():
    out = _check(title="Holiday photos", file_name="beach.pdf")
    assert out["verdict"] == "invalid"
    assert out["reason"].startswith('Orion could not match this to "Solution Architecture Document')
    assert "none of:" in out["reason"] and "SAD" in out["reason"]
    assert (
        out["reason"].count(",") >= 1 and "Rename it or attach the right document." in out["reason"]
    )


def test_no_item_is_valid_with_note():
    assert _check(item_id=None) == {"verdict": "valid", "reason": NO_ITEM_REASON}


def test_empty_file_and_wrong_extension_are_invalid():
    assert _check(file_size=0)["verdict"] == "invalid"
    image = _check(evidence_type="Image", file_name="sad.pdf")
    assert image["verdict"] == "invalid" and "not an image" in image["reason"]
    assert _check(evidence_type="Image", file_name="sad.png")["verdict"] == "valid"
    rec = _check(evidence_type="Recording", file_name="sad.docx")
    assert rec["verdict"] == "invalid" and "recording" in rec["reason"]
    assert _check(evidence_type="Recording", file_name="sad.mp4")["verdict"] == "valid"


def test_link_adds_the_not_opened_note():
    out = _check(file_name=None, file_size=None, url="https://sp.example/sites/SAD/doc")
    assert out["verdict"] == "valid" and LINK_NOTE in out["reason"]
    bad = _check(file_name=None, file_size=None, title="x", url="https://sp.example/a")
    assert bad["verdict"] == "invalid" and LINK_NOTE in bad["reason"]


def _upload(client, headers, user="U10", filename="pen test.pdf", **form):
    data = {"title": "Stress test report", "type": "Document", "item_id": ITEM, **form}
    files = {"file": (filename, b"%PDF-1.4 x" + b" " * 120, "application/pdf")}
    return client.post(
        f"{API}/transitions/{T}/evidence", data=data, files=files, headers=headers(user)
    )


def test_rejection_notifies_the_submitter_and_can_be_resubmitted(client, headers, db, fresh_seed):
    res = _upload(client, headers, title="Holiday photos", filename="beach.pdf")
    assert res.status_code == 201
    ev = res.json()
    assert ev["status"] == "Rejected" and ev["validated_by_orion"] is True
    assert ev["reviewed_by"] is None and "Orion could not match" in ev["review_note"]
    db.expire_all()
    notes = db.scalars(select(Notification).where(Notification.user_id == "U10")).all()
    assert any("Holiday photos" in n.text and n.link == f"/transitions/{T}/evidence" for n in notes)
    from app.models import OutboxMessage

    assert not db.scalars(select(OutboxMessage).where(OutboxMessage.channel == "Email")).all()
    again = _upload(client, headers)
    assert again.json()["status"] == "Accepted"


def test_revalidate_endpoint_only_for_submitted_rows(client, headers, db, fresh_seed):
    ev = _upload(client, headers).json()
    done = client.post(f"{API}/evidence/{ev['id']}/validate", headers=headers("U10"))
    assert done.status_code == 409
    # a row left in Submitted (as before validation existed) can be checked again
    row = db.get(Evidence, ev["id"])
    row.status, row.review_note, row.reviewed_at = "Submitted", None, None
    db.commit()
    assert (
        client.post(f"{API}/evidence/{ev['id']}/validate", headers=headers("U13")).status_code
        == 403
    )
    res = client.post(f"{API}/evidence/{ev['id']}/validate", headers=headers("U10"))
    assert res.status_code == 200, res.text
    assert res.json()["status"] == "Accepted" and res.json()["validated_by_orion"] is True
    assert (
        client.post(f"{API}/evidence/EVD-999/validate", headers=headers("U10")).status_code == 404
    )


def test_orion_chat_still_refuses_to_accept_evidence(client, headers, db, fresh_seed):
    ev = _upload(client, headers, title="Holiday photos", filename="beach.pdf").json()
    assert ev["status"] == "Rejected"
    for phrase in ("Accept this evidence", f"validate {ev['id']}", f"mark {ev['id']} as validated"):
        res = client.post(
            f"{API}/orion/chat",
            json={"message": phrase, "context": {"transition_id": T}},
            headers=headers("U01"),
        )
        assert res.status_code == 200, res.text
    db.expire_all()
    assert db.get(Evidence, ev["id"]).status == "Rejected"


# --- generic words never prove a match (review 2 fix F5) --------------------------------------------
SEED_ITEMS = {
    "FW-006": ("architect sign-off, architecture review, walkthrough"),
    "FW-012": ("PIRA, impact assessment, IAQ, BIA, LRA"),
    "FW-014": ("IRM sign-off, ERS approval"),
    "FW-017": ("test strategy, test plan"),
    "FW-021": ("test results, test report"),
    "FW-035": ("support model, support flow"),
}


def _item_check(item_id, title, file_name, evidence_title=None):
    return validate_evidence(
        item_id=item_id,
        item_title=f"Item {item_id}",
        item_keywords=SEED_ITEMS[item_id],
        item_description="",
        evidence_type="Document",
        title=evidence_title or title,
        file_name=file_name,
        file_size=100,
        url=None,
        text=None,
    )["verdict"]


def test_test_results_file_is_not_a_test_strategy_but_is_the_test_results():
    assert _item_check("FW-017", "Results", "test-results-sit.xlsx") == "invalid"
    assert _item_check("FW-021", "Results", "test-results-sit.xlsx") == "valid"


def test_plain_sign_off_file_matches_no_sign_off_item():
    assert _item_check("FW-006", "Sign-off", "sign-off.docx") == "invalid"
    assert _item_check("FW-014", "Sign-off", "sign-off.docx") == "invalid"


def test_specific_word_or_whole_phrase_still_validates():
    assert _item_check("FW-012", "PIRA sign-off", "PIRA sign-off.xlsx") == "valid"
    assert _item_check("FW-014", "IRM sign-off", "irm-signoff.docx", "IRM sign-off") == "valid"
    assert _item_check("FW-035", "Support model - v2", "Support model - v2.pptx") == "valid"


def test_seeded_flagship_evidence_titles_validate_against_their_items():
    assert (
        _item_check(
            "FW-006", "x", "walkthrough.wav", "Solution & architecture walkthrough - recording"
        )
        == "valid"
    )
    assert _item_check("FW-012", "x", "IAQ.pdf", "IAQ assessment (BIA, LRA)") == "valid"


FW005 = {
    "item_id": "FW-005",
    "item_title": "Solution Architecture Document (SAD)",
    "item_keywords": "SAD, HLD, solution architecture",
}


def test_file_under_100_bytes_is_too_small():
    out = _check(file_size=99)
    assert out["verdict"] == "invalid"
    assert out["reason"] == "The file is too small to be a real document - attach the actual file."
    assert _check(file_size=100)["verdict"] == "valid"


def test_generic_title_words_do_not_validate_alone():
    out = _check(**FW005, title="Holiday overview", file_name="Holiday overview.txt")
    assert out["verdict"] == "invalid"
    out = _check(**FW005, title="Meeting notes about the solution", file_name="m.txt")
    assert out["verdict"] == "invalid"


def test_seeded_testing_keywords_validate():
    import json
    from pathlib import Path

    fw = {
        a["id"]: a
        for a in json.loads(
            (Path(__file__).parents[2] / "seed" / "framework_activities.json").read_text("utf8")
        )
    }
    for item_id, name in [("FW-017", "Testing approach.docx"), ("FW-021", "SIT report.pdf")]:
        a = fw[item_id]
        out = _check(
            item_id=item_id,
            item_title=a["activity"],
            item_keywords=a["keywords"],
            title=name,
            file_name=name,
        )
        assert out["verdict"] == "valid", (item_id, out)
