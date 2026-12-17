"""Wording checks for every generated sentence (FR-AI-06, BR-06)."""

from __future__ import annotations

import re
import unicodedata


def normalise(text: str) -> str:
    # NFC so that "ngủ" never looks like "ngu" + a combining mark.
    return " ".join(unicodedata.normalize("NFC", text).lower().split())


def banned_terms_in(text: str, terms) -> list[str]:
    """The banned terms found as whole words (case-insensitive)."""
    clean = normalise(text)
    found = []
    for term in terms:
        term = normalise(term)
        if term and re.search(rf"(?<!\w){re.escape(term)}(?!\w)", clean):
            found.append(term)
    return found


NUMBER = re.compile(r"\d+(?:[.,]\d+)?")


def numbers_consistent(text: str, allowed: set[str]) -> bool:
    """Every number in the sentence must come from the evidence or the template, so a
    sentence can never state figures that were not measured."""
    return all(n in allowed for n in NUMBER.findall(text))


def check(text: str, terms, allowed_numbers: set[str]) -> list[str]:
    """Problems found in a sentence; empty when it is safe to show."""
    problems = [f"Có từ cấm: {t}" for t in banned_terms_in(text, terms)]
    if not numbers_consistent(text, allowed_numbers):
        problems.append("Có số liệu không khớp với dữ liệu.")
    return problems
