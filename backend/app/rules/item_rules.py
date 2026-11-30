"""Rules A3 / A4 / A5 for moving a checklist item to a done status or N/A. PURE: no DB, no I/O.

* A3 evidence: an item that needs evidence cannot be completed without validated (Accepted) evidence.
* A4 dependency: an item cannot be completed while a prerequisite item is still open.
* A5 key deliverable: a key deliverable can never be N/A.

Every reason is a sentence the UI shows as is (HTTP 409). :func:`validate_depends_on` reports
malformed input (HTTP 422).
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence

from app.rules.constants import DONE_STATUSES, NA_STATUSES, is_open_status


def evidence_violation(
    *,
    item_id: str,
    new_status: str,
    requires_evidence: bool,
    has_validated_evidence: bool,
) -> str | None:
    """A3: a done status needs validated evidence when the item requires it."""
    if new_status in DONE_STATUSES and requires_evidence and not has_validated_evidence:
        return (
            f"Evidence needed: {item_id} needs validated evidence before it can be marked "
            f"{new_status}. Add a file or link on the Evidence tab."
        )
    return None


def blocked_by(depends_on: Sequence[str], status_by_item: Mapping[str, str]) -> list[str]:
    """A4: prerequisite ids that are still open (not done and not N/A). Unknown ids are ignored."""
    return [p for p in depends_on if p in status_by_item and is_open_status(status_by_item[p])]


def dependency_violations(
    *, new_status: str, blocked: Sequence[str], titles: Mapping[str, str]
) -> list[str]:
    """A4: moving to a done status while a prerequisite is open."""
    if new_status not in DONE_STATUSES:
        return []
    return [f"Complete {p} - {titles.get(p, p)} first." for p in blocked]


def key_deliverable_na_violation(
    *, item_id: str, key_deliverable: bool, becomes_na: bool
) -> str | None:
    """A5: key deliverables cannot be marked Not applicable."""
    if key_deliverable and becomes_na:
        return f"{item_id} is a key deliverable and cannot be marked Not applicable."
    return None


def is_na_status(status: str) -> bool:
    return status in NA_STATUSES


def validate_depends_on(
    item_id: str, new_deps: Sequence[str], graph: Mapping[str, Sequence[str]]
) -> list[str]:
    """422 reasons for a new prerequisite list of ``item_id``. ``graph`` maps every playbook item id of
    the transition to its current prerequisites (``item_id`` itself included, before the change)."""
    reasons: list[str] = []
    for dep in dict.fromkeys(new_deps):
        if dep == item_id:
            reasons.append(f"{item_id} cannot depend on itself")
        elif dep not in graph:
            reasons.append(f"Unknown prerequisite '{dep}' (not an item of this transition)")
    if reasons:
        return reasons
    new_graph = {k: list(v) for k, v in graph.items()}
    new_graph[item_id] = list(dict.fromkeys(new_deps))
    for dep in new_graph[item_id]:
        if _reaches(new_graph, dep, item_id):
            reasons.append(f"{dep} already depends on {item_id} - that would be a circle")
    return reasons


def _reaches(graph: Mapping[str, Sequence[str]], start: str, target: str) -> bool:
    """True when ``target`` is reachable from ``start`` through prerequisites."""
    seen: set[str] = set()
    stack = [start]
    while stack:
        node = stack.pop()
        if node == target:
            return True
        if node in seen:
            continue
        seen.add(node)
        stack.extend(graph.get(node, ()))
    return False
