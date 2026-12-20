"""Load test: parents checking progress while their children learn.

    pip install locust
    PERF_PASSWORD=... locust -f perf/locustfile.py --host http://127.0.0.1:8000 \
        --users 200 --spawn-rate 20 --run-time 2m --headless

Accounts come from perf/seed_perf_users.py. Target (SRS NFR-01): at 200 concurrent users,
API reads p95 < 300 ms and writes p95 < 500 ms.
"""

import os
import random  # picks test accounts and lessons; nothing security related
import uuid
from datetime import UTC, datetime, timedelta

from locust import HttpUser, between, task

PASSWORD = os.environ["PERF_PASSWORD"]
USERS = int(os.environ.get("PERF_USERS", "50"))  # accounts seeded, shared by the users
API = "/api/v1"


class Family(HttpUser):
    wait_time = between(1, 3)

    def on_start(self):
        email = f"perf{random.randrange(USERS)}@perf.test"  # noqa: S311
        r = self.client.post(f"{API}/auth/login", json={"email": email, "password": PASSWORD})
        r.raise_for_status()
        self.parent = {"Authorization": f"Bearer {r.json()['access']}"}
        self.child_id = self.client.get(f"{API}/children", headers=self.parent).json()[0]["id"]
        r = self.client.post(
            f"{API}/child-sessions", json={"child_id": self.child_id}, headers=self.parent
        )
        r.raise_for_status()
        self.child = {"Authorization": f"Bearer {r.json()['child_token']}"}
        items = self.client.get(f"{API}/child/categories/math/items", headers=self.child).json()
        self.lessons = [lesson["id"] for lesson in items.get("lessons", [])]

    # ---- parent -----------------------------------------------------------------------
    @task(3)
    def parent_dashboard(self):
        base = f"{API}/children/{self.child_id}"
        self.client.get(f"{API}/children", headers=self.parent)
        self.client.get(
            f"{base}/progress/summary", headers=self.parent, name="/children/[id]/progress/summary"
        )
        self.client.get(
            f"{base}/progress/skills", headers=self.parent, name="/children/[id]/progress/skills"
        )

    @task(1)
    def parent_recommendations(self):
        self.client.get(
            f"{API}/children/{self.child_id}/recommendations",
            headers=self.parent,
            name="/children/[id]/recommendations",
        )

    # ---- child ------------------------------------------------------------------------
    @task(4)
    def child_browse(self):
        self.client.get(f"{API}/child/home", headers=self.child)
        self.client.get(f"{API}/child/categories", headers=self.child)
        self.client.get(
            f"{API}/child/categories/math/items",
            headers=self.child,
            name="/child/categories/[code]/items",
        )

    @task(2)
    def child_plays_lesson(self):
        if not self.lessons:
            return
        lesson_id = random.choice(self.lessons)  # noqa: S311
        lesson = self.client.get(
            f"{API}/child/lessons/{lesson_id}", headers=self.child, name="/child/lessons/[id]"
        ).json()
        items = []
        for activity in lesson.get("activities", []):
            config = activity["config"]
            if activity["interaction_type"] != "counting":
                return  # only counting answers are known without the answer key
            items.append(
                {
                    "content_ref": activity["id"],
                    "answer": [config["count"]],
                    "tries": 1,
                    "hint_used": False,
                    "ms": 3000,
                }
            )
        now = datetime.now(UTC)
        self.client.post(
            f"{API}/child/attempts",
            headers=self.child,
            json={
                "client_attempt_id": str(uuid.uuid4()),
                "lesson_id": lesson_id,
                "status": "completed",
                "started_at": (now - timedelta(minutes=2)).isoformat(),
                "completed_at": now.isoformat(),
                "items": items,
            },
        )
