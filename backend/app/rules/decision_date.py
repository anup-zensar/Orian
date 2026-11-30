"""Next decision date is derived, never typed (FR-020).

It is the AtD date while the transition is before or at the AtD gate (SG4), else the AtO date; none once the transition is at CLOSURE.
Pure function, no database access.
"""

from __future__ import annotations

from datetime import date

from app.rules.constants import GATE_ORDER


def derive_next_decision_date(
    current_gate: str, atd_date: date | None, ato_date: date | None
) -> date | None:
    """AtD date up to and including SG4_ATD, the AtO date after it. ``None`` when that date is not set."""
    order = GATE_ORDER.get(current_gate, 0)
    if order <= GATE_ORDER["SG4_ATD"]:
        return atd_date
    if order > GATE_ORDER["SG6_ATO"]:
        return None  # CLOSURE: nothing is left to decide
    return ato_date
