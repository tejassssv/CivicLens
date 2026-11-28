import asyncio
import os
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

_test_directory = tempfile.TemporaryDirectory()
os.environ["APP_ENV"] = "development"
os.environ["DATABASE_PATH"] = str(Path(_test_directory.name) / "test.sqlite3")
os.environ["SUPABASE_URL"] = "replace_test"
os.environ["SUPABASE_KEY"] = "replace_test"
os.environ["SUPABASE_SERVICE_ROLE_KEY"] = "replace_test"
os.environ.pop("GEMINI_API_KEY", None)
os.environ["ADMIN_API_KEY"] = "test-admin-key"

from backend.main import app
from backend.priority import calculate_priority
from backend import ai_analysis


class BackendWorkflowTests(unittest.TestCase):
    def setUp(self):
        test_name = self.id().replace(".", "_")
        self.upload_directory = Path(_test_directory.name) / f"{test_name}_uploads"
        self.upload_directory.mkdir(parents=True, exist_ok=True)
        os.environ["DATABASE_PATH"] = str(
            Path(_test_directory.name) / f"{test_name}.sqlite3"
        )
        os.environ["UPLOAD_DIRECTORY"] = str(self.upload_directory)
        self.client = TestClient(app)
        self.payload = {
            "issue_type": "Pothole",
            "description": "Large pothole beside the bus stop",
            "latitude": 23.2599,
            "longitude": 77.4126,
            "severity": "High",
            "confidence": 0.9,
            "safety_risk": 70,
        }

    def tearDown(self):
        self.client.close()

    def test_complaint_lifecycle_and_dashboard(self):
        created_response = self.client.post("/complaints", json=self.payload)
        self.assertEqual(created_response.status_code, 201)
        created = created_response.json()
        self.assertGreaterEqual(created["priority_score"], 0)
        self.assertEqual(created["status"], "Submitted")

        complaint_id = created["id"]
        self.assertEqual(
            self.client.get(f"/complaints/{complaint_id}").json()["id"],
            complaint_id,
        )
        listed = self.client.get("/complaints?status=Submitted&limit=10").json()
        self.assertEqual(listed["total"], 1)
        self.assertEqual(len(listed["items"]), 1)

        unauthorized = self.client.patch(
            f"/complaints/{complaint_id}", json={"status": "In Progress"}
        )
        self.assertEqual(unauthorized.status_code, 401)
        updated_response = self.client.patch(
            f"/complaints/{complaint_id}",
            headers={"X-Admin-Key": "test-admin-key"},
            json={"status": "In Progress"},
        )
        self.assertEqual(updated_response.status_code, 200)
        self.assertEqual(updated_response.json()["status"], "In Progress")

        stats = self.client.get("/dashboard/stats").json()
        self.assertEqual(stats["total"], 1)
        self.assertEqual(stats["in_progress"], 1)

    def test_invalid_location_missing_record_and_image_mime(self):
        invalid = self.client.post(
            "/complaints",
            json={**self.payload, "latitude": 91},
        )
        self.assertEqual(invalid.status_code, 422)
        missing = self.client.get(
            "/complaints/00000000-0000-0000-0000-000000000001"
        )
        self.assertEqual(missing.status_code, 404)
        unsupported = self.client.post(
            "/analyze",
            files={"image": ("notes.txt", b"not an image", "text/plain")},
        )
        self.assertEqual(unsupported.status_code, 415)

    def test_image_upload_is_saved_and_served_locally(self):
        response = self.client.post(
            "/complaints",
            data={
                "issue_type": "Garbage Accumulation",
                "description": "Waste bags dumped on the curb",
                "latitude": "23.2599",
                "longitude": "77.4126",
            },
            files={"image": ("scene.webp", b"RIFF\x04\x00\x00\x00WEBP", "image/webp")},
        )
        self.assertEqual(response.status_code, 201, response.text)
        image_url = response.json()["image_url"]
        self.assertIn("/uploads/", image_url)
        image_response = self.client.get(image_url.replace("http://testserver", ""))
        self.assertEqual(image_response.status_code, 200)
        self.assertEqual(image_response.content, b"RIFF\x04\x00\x00\x00WEBP")

    def test_duplicate_reports_are_flagged_without_merging(self):
        first = self.client.post("/complaints", json=self.payload).json()
        second_payload = {
            **self.payload,
            "description": "Large pothole near bus stop",
            "latitude": 23.2600,
            "longitude": 77.4127,
        }
        second = self.client.post("/complaints", json=second_payload).json()
        self.assertEqual(second["possible_duplicates"], [first["id"]])
        self.assertEqual(
            self.client.get("/dashboard/stats").json()["total"],
            2,
        )

    def test_priority_estimate_uses_all_factors(self):
        self.assertGreater(
            calculate_priority("High", 80, 20, 72),
            calculate_priority("Low", 10, 0, 0),
        )

    def test_gemini_result_is_validated_against_analysis_schema(self):
        response = SimpleNamespace(
            parsed={
                "issue_type": "garbage accumulation",
                "description": "Several waste bags are visible on the sidewalk.",
                "severity": "medium",
                "confidence": 0.83,
                "recommended_action": "Refer the location for municipal inspection.",
            },
            text=None,
        )
        client = SimpleNamespace(
            aio=SimpleNamespace(
                models=SimpleNamespace(generate_content=AsyncMock(return_value=response))
            )
        )
        with patch.object(ai_analysis, "_get_client", return_value=client):
            result = asyncio.run(ai_analysis.analyze_civic_image(b"image", "image/png"))
        self.assertEqual(result.issue_type, "Garbage Accumulation")
        self.assertEqual(result.severity, "Medium")

    def test_openapi_documents_json_and_multipart_complaint_submission(self):
        openapi = self.client.get("/openapi.json").json()
        content = openapi["paths"]["/complaints"]["post"]["requestBody"]["content"]
        self.assertIn("application/json", content)
        self.assertIn("multipart/form-data", content)


if __name__ == "__main__":
    unittest.main()


def tearDownModule():
    _test_directory.cleanup()
