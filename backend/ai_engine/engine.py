"""Entry point: context in, explained recommendations out (no database access)."""

from __future__ import annotations

from .explanation import explain_all
from .recommendation import CHILD, PARENT, recommend
from .schemas import ChildContext, Recommendation
from .settings import RuleSettings


def run(
    ctx: ChildContext, settings: RuleSettings, templates: dict[tuple[str, str], str]
) -> dict[str, list[Recommendation]]:
    """Recommendations for the child screen and for the parent, explained."""
    return {
        audience: explain_all(recommend(ctx, settings, audience), ctx, templates, settings)
        for audience in (CHILD, PARENT)
    }
