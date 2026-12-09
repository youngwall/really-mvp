import unittest
import uuid

from app import app, db


class MvpFlowTest(unittest.TestCase):
    def setUp(self):
        app.config.update(TESTING=True, SQLALCHEMY_DATABASE_URI="sqlite:///:memory:")
        self.client = app.test_client()

    def test_full_flow(self):
        username = "flow_" + uuid.uuid4().hex[:10]
        r = self.client.post("/api/register", json={"username": username, "password": "pass1234", "name": "민준"})
        self.assertEqual(r.status_code, 200)
        r = self.client.post("/api/login", json={"username": username, "password": "pass1234"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.client.get("/api/questions").status_code, 200)
        answers = [{"question_no": n, "selected": 1, "confidence": 2 if n == 3 else 4, "bookmarked": n == 3, "elapsed_seconds": 60 if n == 3 else 20, "gaze": {"passage_ms": 1000, "choices_ms": 1200 if n == 3 else 300, "other_ms": 200, "valid_samples": 40, "missing_samples": 2}} for n in range(1, 6)]
        r = self.client.post("/api/attempts", json={"answers": answers, "elapsed_seconds": 140})
        self.assertEqual(r.status_code, 200)
        attempt_id = r.get_json()["attempt_id"]
        detail = self.client.get(f"/api/attempts/{attempt_id}").get_json()
        self.assertEqual(detail["score"], 100)
        self.assertTrue(detail["answers"][2]["attention"])
        self.assertIsNotNone(detail["answers"][2]["gaze"]["choices_pct"])
        self.assertEqual(detail["answers"][2]["gaze"]["untracked_ms"], 57600)
        self.assertIsNotNone(detail["answers"][2]["gaze"]["untracked_pct"])
        self.assertEqual(len(self.client.get("/api/saved").get_json()), 1)
        second = self.client.post("/api/attempts", json={"answers": answers, "elapsed_seconds": 120})
        self.assertEqual(second.status_code, 200)
        self.assertEqual(len(self.client.get("/api/attempts").get_json()), 2)


if __name__ == "__main__":
    unittest.main()
