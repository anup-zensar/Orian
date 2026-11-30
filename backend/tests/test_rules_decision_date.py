"""The next decision date is derived from the AtD / AtO dates (FR-020)."""

from datetime import date

import pytest

from app.rules.constants import GATES
from app.rules.decision_date import derive_next_decision_date

ATD = date(2027, 3, 1)
ATO = date(2027, 6, 1)


@pytest.mark.parametrize("gate", ["SG0", "SG2", "SG3", "SG4_ATD"])
def test_atd_date_up_to_and_including_the_atd_gate(gate) -> None:
    assert derive_next_decision_date(gate, ATD, ATO) == ATD


@pytest.mark.parametrize("gate", ["SG5_HYPERCARE", "SG6_ATO"])
def test_ato_date_after_the_atd_gate(gate) -> None:
    assert derive_next_decision_date(gate, ATD, ATO) == ATO


def test_closed_out_transition_has_no_decision_date() -> None:
    assert derive_next_decision_date("CLOSURE", ATD, ATO) is None


def test_missing_date_gives_none() -> None:
    assert derive_next_decision_date("SG3", None, ATO) is None
    assert derive_next_decision_date("SG5_HYPERCARE", ATD, None) is None


def test_every_gate_is_covered() -> None:
    assert all(derive_next_decision_date(g, ATD, ATO) in (ATD, ATO, None) for g in GATES)
