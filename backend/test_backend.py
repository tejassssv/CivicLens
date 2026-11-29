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
os.environ["GEMINI_API_KEY"] = "replace_test"
os.environ["GEMINI_MODEL"] = "gemini-3.5-flash-lite"
os.environ["ADMIN_API_KEY"] = "test-admin-key"

from backend.main import app
from backend.priority import calculate_priority
from backend import ai_analysis, database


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

    def test_complaint_response_omits_supabase_user_id(self):
        created_at = "2026-11-29T00:00:00+00:00"
        record = {
            "id": "00000000-0000-0000-0000-000000000001",
            **self.payload,
            "confirmation_count": 0,
            "priority_score": 0,
            "status": "Submitted",
            "image_url": None,
            "recommended_action": None,
            "possible_duplicates": [],
            "created_at": created_at,
            "updated_at": created_at,
            "user_id": None,
        }
        with (
            patch.object(database, "get_all_complaints_for_matching", return_value=[]),
            patch.object(database, "create_complaint", return_value=record),
        ):
            response = self.client.post("/complaints", json=self.payload)

        self.assertEqual(response.status_code, 201, response.text)
        self.assertNotIn("user_id", response.json())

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

    def test_submission_does_not_reanalyze_image_when_details_are_provided(self):
        image = b"\x89PNG\r\n\x1a\nimage"
        with (
            patch.object(ai_analysis, "is_configured", return_value=True),
            patch.object(ai_analysis, "analyze_civic_image", new=AsyncMock()) as analyze,
        ):
            response = self.client.post(
                "/complaints",
                data={
                    "issue_type": "Other",
                    "description": "Check the reported issue.",
                    "latitude": "23.2599",
                    "longitude": "77.4126",
                    "severity": "Medium",
                    "confidence": "0",
                },
                files={"image": ("report.png", image, "image/png")},
            )

        self.assertEqual(response.status_code, 201, response.text)
        self.assertEqual(response.json()["issue_type"], "Other")
        analyze.assert_not_awaited()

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

    def test_supabase_dashboard_url_is_rejected_as_api_url(self):
        with patch.dict(
            os.environ,
            {
                "SUPABASE_URL": "https://supabase.com/dashboard/project/test/database",
                "SUPABASE_SERVICE_ROLE_KEY": "test-service-role-key",
            },
        ):
            with self.assertRaisesRegex(
                database.PersistenceConfigurationError, "project API URL"
            ):
                database.storage_mode()

    def test_gemini_image_request_uses_vision_payload_and_validates_result(self):
        response = SimpleNamespace(
            text=(
                '{"issue_type":"garbage accumulation",'
                '"description":"Several waste bags are visible on the sidewalk.",'
                '"severity":"medium","confidence":0.83,'
                '"recommended_action":"Refer the location for municipal inspection."}'
            )
        )
        generate_content = AsyncMock(return_value=response)
        client = SimpleNamespace(
            aio=SimpleNamespace(
                models=SimpleNamespace(generate_content=generate_content)
            )
        )
        with patch.object(ai_analysis, "_get_client", return_value=client):
            result = asyncio.run(ai_analysis.analyze_civic_image(b"image", "image/png"))
        request_call = generate_content.await_args
        if request_call is None:
            self.fail("Gemini generate_content was not called.")
        request = request_call.kwargs
        self.assertEqual(request["model"], "gemini-3.5-flash-lite")
        self.assertEqual(request["config"].response_mime_type, "application/json")
        self.assertEqual(request["config"].response_schema, ai_analysis.ComplaintAnalysis)
        self.assertNotIn(
            "additionalProperties",
            ai_analysis.ComplaintAnalysis.model_json_schema(),
        )
        image_part = request["contents"][1]
        self.assertEqual(image_part.inline_data.mime_type, "image/png")
        self.assertEqual(image_part.inline_data.data, b"image")
        self.assertEqual(result.issue_type, "Garbage Accumulation")
        self.assertEqual(result.severity, "Medium")

    def test_gemini_requires_api_key(self):
        with patch.dict(os.environ, {"GEMINI_API_KEY": ""}):
            self.assertFalse(ai_analysis.is_configured())
            with self.assertRaisesRegex(
                ai_analysis.AIAnalysisNotConfigured, "GEMINI_API_KEY"
            ):
                ai_analysis._get_client()

    def test_openapi_documents_json_and_multipart_complaint_submission(self):
        openapi = self.client.get("/openapi.json").json()
        content = openapi["paths"]["/complaints"]["post"]["requestBody"]["content"]
        self.assertIn("application/json", content)
        self.assertIn("multipart/form-data", content)


if __name__ == "__main__":
    unittest.main()


def tearDownModule():
    _test_directory.cleanup()
