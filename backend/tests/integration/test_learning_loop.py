"""One learning loop across modules, through the public API only.

child attempt (progress) → parent report (progress) → teacher view within scope (classrooms)
→ AI suggestions after consent (recommendations) → consent withdrawn → everything closes.
Each module has its own tests; this checks that they agree with each other.
"""

import pytest

from apps.classrooms.tests.test_classrooms import ALL, join
from apps.progress.tests.test_progress import lesson_payload
from conftest import PRIVACY

pytestmark = pytest.mark.django_db


def test_learning_loop(
    child_client, tclient, classroom, content, django_capture_on_commit_callbacks
):
    parent_client, child, profile = child_client()
    base = f"/api/v1/children/{profile.pk}"

    with django_capture_on_commit_callbacks(execute=True):
        wrong = lesson_payload(content, answers=([2], ["b"], {"x": "g2", "y": "g1"}))
        assert child.post("/api/v1/child/attempts", wrong, format="json").status_code == 201
        assert (
            child.post("/api/v1/child/attempts", lesson_payload(content), format="json").status_code
            == 201
        )

    summary = parent_client.get(f"{base}/progress/summary?period=30d").data
    results = parent_client.get(f"{base}/results").data
    total = results["count"] if isinstance(results, dict) and "count" in results else len(results)
    assert total == 2
    assert summary  # the report answers with data for this child

    # A teacher only sees the child once the parent connects them, and sees the same history.
    assert tclient.get(f"{base}/results").status_code == 404
    assert join(parent_client, classroom, profile, scopes=ALL).status_code in (200, 201)
    teacher_results = tclient.get(f"{base}/results").data
    assert teacher_results == results

    # Without AI consent: age-based suggestions only.
    recs = parent_client.get(f"{base}/recommendations").data
    assert recs["ai_enabled"] is False
    assert {r["reason_code"] for r in recs["results"]} <= {"AGE_PATH"}

    with django_capture_on_commit_callbacks(execute=True):
        granted = parent_client.post(
            "/api/v1/me/consents",
            {"consent_type": "ai_analysis", "policy_version": PRIVACY, "child_id": str(profile.pk)},
            format="json",
        )
    assert granted.status_code == 201, granted.content
    recs = parent_client.get(f"{base}/recommendations").data
    assert recs["ai_enabled"] is True
    assert any(r["reason_code"] != "AGE_PATH" for r in recs["results"])
    assert child.get("/api/v1/child/home").status_code == 200

    # Withdrawing child-data consent closes child mode and the teacher's access at once.
    consents = parent_client.get("/api/v1/me/consents").data
    consents = consents["results"] if isinstance(consents, dict) else consents
    data_consent = next(c for c in consents if c["consent_type"] == "child_data_processing")
    assert parent_client.post(f"/api/v1/me/consents/{data_consent['id']}/withdraw").status_code in (
        200,
        204,
    )
    assert child.get("/api/v1/child/home").status_code in (401, 403)
    assert tclient.get(f"{base}/results").status_code == 404
