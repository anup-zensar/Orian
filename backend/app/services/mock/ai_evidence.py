"""Mock AIService.validate_evidence (client review 2, E2). Deterministic: same input -> same verdict.

The Orion agent checks that evidence exists and looks like the right one for its checklist item:
the file is not empty, the extension fits the type, and the title / file name / link / text mention
a significant word of the item (its title or search keywords, e.g. SAD, HLD, PIRA). It only returns
a verdict and a reason; the domain stores it (BR-050 as narrowed for evidence).
"""

from __future__ import annotations

import re
from pathlib import PurePosixPath
from typing import Any

IMAGE_EXT = frozenset({".png", ".jpg", ".jpeg", ".gif"})
RECORDING_EXT = frozenset({".mp3", ".mp4", ".m4a", ".wav", ".mov", ".webm", ".mkv", ".avi", ".wmv"})
LINK_NOTE = (
    "Link not opened (SharePoint access is an open question) - checked the title and address only."
)
MIN_FILE_BYTES = 100  # A-119: the mock does not read content; the live AI does
TOO_SMALL_REASON = "The file is too small to be a real document - attach the actual file."
NO_ITEM_REASON = "Not linked to a checklist item - nothing to check against"
_STOP = frozenset(
    {
        "and", "the", "for", "with", "from", "that", "this", "into", "plan", "process", "procedure",
        "matrix", "evidence", "document", "documents", "support", "service", "level", "global",
        "central", "applicable", "any", "are", "all", "has", "have", "per", "not", "new", "its",
        "was", "can", "will", "use", "used", "using", "your", "our", "their", "when", "where",
        "how", "what", "who", "file", "final", "draft", "version", "copy", "report", "review",
        "completed", "complete", "signed", "approved",
    }
)  # fmt: skip
# Words too common in file names to prove a match on their own; they only count inside a whole
# keyword phrase (e.g. "test results", "support model", "architect sign-off").
_GENERIC = frozenset(
    {
        "test", "tests", "testing", "sign", "off", "signoff", "model", "models", "support",
        "design", "data", "system", "plan", "result", "approval", "approve", "management",
        "assessment", "analysis", "check", "list", "template", "readiness", "operation",
        "operations", "team", "meeting", "email", "mail", "record", "recording", "overview",
        "solution", "notes", "note", "summary", "approach", "document", "report", "results",
    }
)  # fmt: skip
_WORD_RE = re.compile(r"[A-Za-z][A-Za-z&]*[A-Za-z]|[A-Za-z]")


def _stem(word: str) -> str:
    for suffix in ("ing", "ies", "es", "s"):
        if len(word) > len(suffix) + 3 and word.endswith(suffix):
            return word[: -len(suffix)] + ("y" if suffix == "ies" else "")
    return word


def significant_words(text: str) -> list[str]:
    """Words of >= 3 letters that are not stop words; abbreviations (SAD, R&M) are kept as typed."""
    found: list[str] = []
    for word in _WORD_RE.findall(text or ""):
        low = word.lower()
        if len(word) >= 3 and low not in _STOP and low not in found:
            found.append(low)
    return found


def _phrases(keywords: str) -> list[list[str]]:
    """Each comma-separated keyword with two or more words, as stemmed tokens (stop words kept)."""
    found: list[list[str]] = []
    for part in re.split(r"[,;]", keywords or ""):
        tokens = [_stem(w.lower()) for w in _WORD_RE.findall(part)]
        if len(tokens) >= 2:
            found.append(tokens)
    return found


def _item_words(item_title: str, keywords: str) -> list[str]:
    """Specific single words that count on their own (generic words like test / sign / off do not)."""
    words = [w for w in significant_words(item_title) if w not in _GENERIC]
    for part in re.split(r"[,;]", keywords or ""):
        part = part.strip()
        if not part:
            continue
        for word in significant_words(part) or ([part.lower()] if len(part) >= 2 else []):
            if word not in words and word not in _GENERIC:
                words.append(word)
    return words


def _short_keywords(keywords: str) -> list[str]:
    """Keywords that are exactly two letters (IP, DR, KT): too short for ``significant_words``, so
    they count only as a whole token of the title / file name (``ip`` inside ``ship`` never does).
    """
    found: list[str] = []
    for part in re.split(r"[,;]", keywords or ""):
        part = part.strip()
        if len(part) == 2 and part.isalpha() and part.lower() not in found:
            found.append(part.lower())
    return found


def _keyword_hint(keywords: str, item_title: str) -> str:
    """What to put in the title, in the words the item's keywords use (at most 4)."""
    parts = [p.strip() for p in re.split(r"[,;]", keywords or "") if p.strip()]
    return ", ".join(parts[:4]) or item_title


def _extension(name: str | None) -> str:
    return PurePosixPath((name or "").replace("\\", "/")).suffix.lower()


def _show(words: list[str]) -> str:
    return ", ".join(w.upper() if len(w) <= 4 else w for w in words)


def validate_evidence(
    item_id: str | None,
    item_title: str | None,
    item_keywords: str | None,
    item_description: str | None,
    evidence_type: str,
    title: str,
    file_name: str | None,
    file_size: int | None,
    url: str | None,
    text: str | None,
) -> dict[str, Any]:
    """{verdict: 'valid' | 'invalid', reason: str}. ``item_description`` is context only."""
    is_link = bool(url) and not file_name
    note = f" {LINK_NOTE}" if is_link else ""
    if file_name and file_size is not None and file_size <= 0:
        return {"verdict": "invalid", "reason": f"The file {file_name} is empty. Attach the file."}
    if file_name and file_size is not None and file_size < MIN_FILE_BYTES:
        return {"verdict": "invalid", "reason": TOO_SMALL_REASON}
    ext = _extension(file_name)
    if file_name and evidence_type == "Image" and ext not in IMAGE_EXT:
        return {
            "verdict": "invalid",
            "reason": f"{file_name} is not an image (png, jpg, jpeg or gif expected).",
        }
    if file_name and evidence_type == "Recording" and ext not in RECORDING_EXT:
        return {"verdict": "invalid", "reason": f"{file_name} is not an audio or video recording."}
    if not item_id:
        return {"verdict": "valid", "reason": NO_ITEM_REASON}

    wanted = _item_words(item_title or "", item_keywords or "")
    stem = PurePosixPath((file_name or "").replace("\\", "/")).stem
    haystack = " ".join(part for part in (title, stem, url, text) if part)
    have = {_stem(w) for w in significant_words(haystack)}
    all_tokens = {_stem(w.lower()) for w in _WORD_RE.findall(haystack)}
    hits = [w for w in wanted if _stem(w) in have]
    hits += [w for w in _short_keywords(item_keywords or "") if w in all_tokens and w not in hits]
    phrases = [
        " ".join(p) for p in _phrases(item_keywords or "") if all(t in all_tokens for t in p)
    ]
    if hits or phrases:
        shown_hits = [*phrases, *hits][:3]
        return {
            "verdict": "valid",
            "reason": f'Matches "{item_title}": mentions {_show(shown_hits)}.{note}',
        }
    hint = _keyword_hint(item_keywords or "", item_title or "")
    return {
        "verdict": "invalid",
        "reason": (
            f'Orion could not match this to "{item_title}". Try a title or file name with: '
            f"{hint}.{note}"
        ),
    }
