"""AI scenario suite (doc 12: "Bộ kịch bản AI pass 100%") and unit tests of the engine."""

from dataclasses import replace

import pytest

from ai_engine import analyzer, engine, explanation, rules, safety, scenarios, settings
from ai_engine.schemas import Feedback
from ai_engine.settings import RuleSettings, from_values, validate_value
from ai_engine.templates_default import CHILD, PARENT

TEMPLATES = {(k, "parent"): v for k, v in PARENT.items()} | {
    (k, "child"): v for k, v in CHILD.items()
}
DEFAULT = RuleSettings()


@pytest.mark.parametrize("scenario", scenarios.SCENARIOS, ids=lambda s: s.key)
def test_scenario(scenario):
    result = engine.run(scenario.ctx, DEFAULT, TEMPLATES)
    assert scenarios.check(scenario, result, DEFAULT) == []


@pytest.mark.parametrize("scenario", scenarios.SCENARIOS, ids=lambda s: s.key)
def test_every_explanation_comes_from_an_approved_template(scenario):
    result = engine.run(scenario.ctx, DEFAULT, TEMPLATES)
    for rec in result["parent"] + result["child"]:
        assert rec.explanation_source == "template", rec
        assert rec.explanation


def test_result_is_deterministic():
    ctx = scenarios.SCENARIOS[2].ctx
    first = engine.run(ctx, DEFAULT, TEMPLATES)
    assert engine.run(ctx, DEFAULT, TEMPLATES) == first


class TestAnalyzer:
    def test_levels_follow_the_thresholds(self):
        stats = analyzer.skill_stats(scenarios._struggling(), scenarios.NOW, DEFAULT)
        row = stats["s-count5"]
        assert (row.n_attempts, row.n_items, row.level) == (4, 20, analyzer.EXPLORING)
        mastered = analyzer.skill_stats(scenarios._mastered(), scenarios.NOW, DEFAULT)
        assert mastered["s-count5"].level == analyzer.MASTERED
        assert mastered["s-count5"].first_try_rate == 1.0

    def test_below_threshold_is_insufficient(self):
        few = [scenarios.attempt(1, "l-count5-a", "s-count5", 5, 5)] * 2
        row = analyzer.skill_stats(few, scenarios.NOW, DEFAULT)["s-count5"]
        assert row.level == analyzer.INSUFFICIENT
        assert analyzer.data_sufficiency(row, DEFAULT) == "low"

    def test_window_hints_and_trend(self):
        attempts = [
            scenarios.attempt(40, "l-count5-a", "s-count5", 0, 5),  # outside the window
            scenarios.attempt(25, "l-count5-a", "s-count5", 1, 5, hints=2),
            scenarios.attempt(2, "l-count5-a", "s-count5", 5, 5),
        ]
        row = analyzer.skill_stats(attempts, scenarios.NOW, DEFAULT)["s-count5"]
        assert row.n_attempts == 2 and row.n_items == 10
        assert row.hint_rate == 0.2
        assert row.trend == 0.8  # 5/5 recently against 1/5 before
        assert row.days_since_last == 2

    def test_recent_answers_weigh_more(self):
        old_good = [scenarios.attempt(28, "x", "s-count5", 5, 5)] + [
            scenarios.attempt(1, "x", "s-count5", 0, 5)
        ]
        row = analyzer.skill_stats(old_good, scenarios.NOW, DEFAULT)["s-count5"]
        assert row.weighted_accuracy < 0.5

    def test_sufficiency_levels(self):
        many = [scenarios.attempt(d, "x", "s-count5", 4, 5) for d in range(1, 8)]
        row = analyzer.skill_stats(many, scenarios.NOW, DEFAULT)["s-count5"]
        assert analyzer.data_sufficiency(row, DEFAULT) == "high"
        assert analyzer.data_sufficiency(None, DEFAULT) == "low"


class TestRules:
    def test_without_consent_no_learning_data_is_used(self):
        ctx = scenarios.context(scenarios._struggling(), ai=False)
        needs = rules.evaluate(ctx, {}, DEFAULT)
        assert {n.reason_code for n in needs} == {rules.AGE_PATH}
        for rec in engine.run(ctx, DEFAULT, TEMPLATES)["parent"]:
            assert set(rec.evidence) == {"window_days", "reason_code", "score"}

    def test_level_up_needs_a_next_skill(self):
        ctx = scenarios.context(scenarios._mastered())
        stats = analyzer.skill_stats(ctx.attempts, ctx.now, DEFAULT)
        assert rules.next_skill_id(ctx, "s-count5", stats) == "s-count10"
        assert rules.next_skill_id(ctx, "s-shapes", stats) is None

    def test_done_feedback_is_respected(self):
        ctx = scenarios.context(feedback=Feedback(done=frozenset({"l-letters"})))
        ids = [r.target_id for r in engine.run(ctx, DEFAULT, TEMPLATES)["parent"]]
        assert "l-letters" not in ids and "g-letters" in ids

    def test_counts_follow_settings(self):
        ctx = scenarios.context(scenarios._struggling())
        tight = replace(DEFAULT, child_count=1, parent_count=2)
        result = engine.run(ctx, tight, TEMPLATES)
        assert len(result["child"]) == 1 and len(result["parent"]) == 2


class TestExplanationSafety:
    def test_banned_template_falls_back(self):
        templates = dict(TEMPLATES)
        templates[(rules.PRACTICE_MORE, "parent")] = "Bé còn kém ở {skill_name}."
        result = engine.run(scenarios.context(scenarios._struggling()), DEFAULT, templates)
        rec = next(r for r in result["parent"] if r.reason_code == rules.PRACTICE_MORE)
        assert rec.explanation_source == "fallback"
        assert "kém" not in rec.explanation

    def test_missing_template_falls_back(self):
        result = engine.run(scenarios.context(), DEFAULT, {})
        assert all(r.explanation_source == "fallback" for r in result["parent"])

    def test_template_needing_absent_value_falls_back(self):
        templates = dict(TEMPLATES)
        templates[(rules.EXPLORE_NEW, "parent")] = "{n_items} câu với {target_title}"
        rec = engine.run(scenarios.context(), DEFAULT, templates)["parent"][0]
        assert rec.explanation_source == "fallback"

    def test_whole_words_only(self):
        terms = DEFAULT.banned_terms
        assert safety.banned_terms_in("Bé KÉM tập trung", terms) == ["kém"]
        assert safety.banned_terms_in("Bé thích ăn kem và ngủ ngon", terms) == []
        assert safety.banned_terms_in("Rối   loạn", terms) == ["rối loạn"]

    def test_numbers_must_come_from_evidence(self):
        assert safety.numbers_consistent("bé làm 12 câu", {"12"})
        assert not safety.numbers_consistent("bé làm 13 câu", {"12"})

    def test_validate_template(self):
        assert explanation.validate_template("Bé thử {target_title}.", DEFAULT.banned_terms) == []
        problems = explanation.validate_template("{ten_be} kém quá {", DEFAULT.banned_terms)
        assert problems == ["Dấu ngoặc nhọn { } không đúng."]
        problems = explanation.validate_template("{ten_be} rất kém", DEFAULT.banned_terms)
        assert any("ten_be" in p for p in problems) and any("kém" in p for p in problems)

    def test_default_templates_are_valid(self):
        for text in list(PARENT.values()) + list(CHILD.values()):
            assert explanation.validate_template(text, DEFAULT.banned_terms) == []


class TestSettings:
    def test_validation(self):
        assert validate_value("min_items", 12) == 12
        with pytest.raises(ValueError):
            validate_value("min_items", 0)
        with pytest.raises(ValueError):
            validate_value("min_items", 2.5)
        with pytest.raises(ValueError):
            validate_value("weights", {"need": 1, "goal": 1, "staleness": 0, "novelty": 0})
        with pytest.raises(ValueError):
            validate_value("banned_terms", ["kém"])
        terms = validate_value("banned_terms", [*settings.DEFAULT_BANNED_TERMS, "  Lười  "])
        assert terms[-1] == "lười"
        with pytest.raises(ValueError):
            validate_value("unknown", 1)

    def test_consistency(self):
        with pytest.raises(ValueError):
            from_values({"exploring_below": 0.9, "mastery_threshold": 0.85})
        assert from_values({"min_items": 20, "unknown": 1}).min_items == 20
