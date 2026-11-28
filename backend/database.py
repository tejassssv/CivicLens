"""Persistence and image storage for Supabase, with explicit local dev storage."""

import os
import json
import sqlite3
from pathlib import Path
from contextlib import contextmanager
from typing import Any
from urllib.parse import urlparse
from uuid import UUID

from dotenv import load_dotenv
from postgrest.types import CountMethod
from supabase import Client, create_client

load_dotenv(Path(__file__).with_name(".env"))

COMPLAINTS_TABLE = "complaints"
IMAGE_BUCKET = os.getenv("SUPABASE_STORAGE_BUCKET", "complaint-images")

_supabase_client: Client | None = None


class PersistenceError(RuntimeError):
    """Raised when a configured persistence operation fails."""


class PersistenceConfigurationError(RuntimeError):
    """Raised when production persistence credentials are missing or incomplete."""


def _credentials() -> tuple[str | None, str | None]:
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    if not key or key.casefold().startswith("replace_"):
        key = os.getenv("SUPABASE_KEY")
    if url and url.casefold().startswith("replace_"):
        url = None
    if key and key.casefold().startswith("replace_"):
        key = None
    if bool(url) != bool(key):
        raise PersistenceConfigurationError(
            "Set both SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_KEY)."
        )
    if url:
        parsed_url = urlparse(url)
        if parsed_url.scheme not in {"http", "https"} or not parsed_url.netloc:
            raise PersistenceConfigurationError(
                "SUPABASE_URL must be the project's API URL, not a dashboard URL."
            )
        if (
            parsed_url.netloc.casefold() in {"supabase.com", "www.supabase.com"}
            and parsed_url.path.startswith("/dashboard/")
        ):
            raise PersistenceConfigurationError(
                "Use the Supabase project API URL (https://<project-ref>.supabase.co), "
                "not the dashboard URL."
            )
    return url, key


def storage_mode() -> str:
    url, key = _credentials()
    if url and key:
        return "supabase"
    if os.getenv("APP_ENV", "development").casefold() == "production":
        raise PersistenceConfigurationError(
            "Supabase credentials are required when APP_ENV=production."
        )
    return "sqlite"


def _sqlite_path() -> Path:
    configured_path = os.getenv("DATABASE_PATH")
    return Path(configured_path) if configured_path else Path(__file__).with_name("civiclens.db")


def _sqlite_connection() -> sqlite3.Connection:
    path = _sqlite_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(path, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA journal_mode=WAL")
    connection.execute(
        """
        CREATE TABLE IF NOT EXISTS complaints (
            id TEXT PRIMARY KEY,
            issue_type TEXT NOT NULL,
            description TEXT NOT NULL,
            latitude REAL NOT NULL,
            longitude REAL NOT NULL,
            severity TEXT NOT NULL,
            confidence REAL NOT NULL,
            safety_risk REAL NOT NULL,
            confirmation_count INTEGER NOT NULL DEFAULT 0,
            priority_score REAL NOT NULL,
            status TEXT NOT NULL,
            image_url TEXT,
            recommended_action TEXT,
            possible_duplicates TEXT NOT NULL DEFAULT '[]',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
        """
    )
    existing_columns = {
        row["name"] for row in connection.execute("PRAGMA table_info(complaints)").fetchall()
    }
    if "safety_risk" not in existing_columns:
        connection.execute("ALTER TABLE complaints ADD COLUMN safety_risk REAL NOT NULL DEFAULT 0")
    if "confirmation_count" not in existing_columns:
        connection.execute(
            "ALTER TABLE complaints ADD COLUMN confirmation_count INTEGER NOT NULL DEFAULT 0"
        )
    if "priority_score" not in existing_columns:
        connection.execute(
            "ALTER TABLE complaints ADD COLUMN priority_score REAL NOT NULL DEFAULT 0"
        )
    if "recommended_action" not in existing_columns:
        connection.execute("ALTER TABLE complaints ADD COLUMN recommended_action TEXT")
    if "possible_duplicates" not in existing_columns:
        connection.execute(
            "ALTER TABLE complaints ADD COLUMN possible_duplicates TEXT NOT NULL DEFAULT '[]'"
        )
    connection.execute(
        "CREATE INDEX IF NOT EXISTS complaints_created_at_idx ON complaints (created_at DESC)"
    )
    connection.execute(
        "CREATE INDEX IF NOT EXISTS complaints_status_idx ON complaints (status)"
    )
    connection.commit()
    return connection


@contextmanager
def _connection():
    connection = None
    try:
        connection = _sqlite_connection()
        yield connection
        connection.commit()
    except sqlite3.Error as exc:
        if connection is not None:
            connection.rollback()
        raise PersistenceError("Local SQLite operation failed.") from exc
    finally:
        if connection is not None:
            connection.close()


def _decode_sqlite_row(row: sqlite3.Row) -> dict[str, Any]:
    result = {key: row[key] for key in row.keys()}
    result["possible_duplicates"] = json.loads(result["possible_duplicates"])
    return result


def _as_record(value: Any) -> dict[str, Any]:
    if not isinstance(value, dict):
        raise PersistenceError("Supabase returned an invalid complaint record.")
    return {str(key): item for key, item in value.items()}


def _sqlite_record_values(record: dict[str, Any]) -> tuple[Any, ...]:
    return (
        str(record["id"]),
        record["issue_type"],
        record["description"],
        record["latitude"],
        record["longitude"],
        record["severity"],
        record["confidence"],
        record["safety_risk"],
        record["confirmation_count"],
        record["priority_score"],
        record["status"],
        record.get("image_url"),
        record.get("recommended_action"),
        json.dumps(record.get("possible_duplicates", [])),
        record["created_at"],
        record["updated_at"],
    )


def _client() -> Client:
    global _supabase_client
    if storage_mode() != "supabase":
        raise PersistenceConfigurationError("Supabase is not configured.")
    if _supabase_client is None:
        url, key = _credentials()
        if url is None or key is None:
            raise PersistenceConfigurationError(
                "Set both SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
            )
        _supabase_client = create_client(url, key)
    return _supabase_client


def local_upload_directory() -> Path:
    configured_directory = os.getenv("UPLOAD_DIRECTORY")
    return Path(configured_directory) if configured_directory else Path(__file__).with_name("uploads")


def check_storage() -> str:
    mode = storage_mode()
    if mode == "sqlite":
        with _connection() as connection:
            connection.execute("SELECT 1").fetchone()
        return mode
    try:
        _client().table(COMPLAINTS_TABLE).select("id").limit(1).execute()
        return mode
    except Exception as exc:
        raise PersistenceError("Configured Supabase storage is unavailable.") from exc


def create_complaint(record: dict[str, Any]) -> dict[str, Any]:
    mode = storage_mode()
    if mode == "sqlite":
        with _connection() as connection:
            connection.execute(
                """
                INSERT INTO complaints (
                    id, issue_type, description, latitude, longitude, severity,
                    confidence, safety_risk, confirmation_count, priority_score,
                    status, image_url, recommended_action,
                    possible_duplicates, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                _sqlite_record_values(record),
            )
        return dict(record)
    try:
        response = _client().table(COMPLAINTS_TABLE).insert(record).execute()
        if not response.data:
            raise PersistenceError("Supabase did not return the inserted complaint.")
        return _as_record(response.data[0])
    except PersistenceError:
        raise
    except Exception as exc:
        raise PersistenceError("Could not save complaint to Supabase.") from exc


def get_complaints(
    *,
    status: str | None = None,
    issue_type: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> tuple[list[dict[str, Any]], int]:
    mode = storage_mode()
    if mode == "sqlite":
        clauses = []
        parameters: list[Any] = []
        if status:
            clauses.append("status = ?")
            parameters.append(status)
        if issue_type:
            clauses.append("issue_type = ?")
            parameters.append(issue_type)
        where = f" WHERE {' AND '.join(clauses)}" if clauses else ""
        with _connection() as connection:
            total = connection.execute(
                f"SELECT COUNT(*) FROM complaints{where}", parameters
            ).fetchone()[0]
            rows = connection.execute(
                f"SELECT * FROM complaints{where} ORDER BY created_at DESC LIMIT ? OFFSET ?",
                [*parameters, limit, offset],
            ).fetchall()
        return [_decode_sqlite_row(row) for row in rows], int(total)
    try:
        query = (
            _client()
            .table(COMPLAINTS_TABLE)
            .select("*", count=CountMethod.exact)
            .order("created_at", desc=True)
        )
        if status:
            query = query.eq("status", status)
        if issue_type:
            query = query.eq("issue_type", issue_type)
        response = query.range(offset, offset + limit - 1).execute()
        return [_as_record(item) for item in response.data or []], int(response.count or 0)
    except Exception as exc:
        raise PersistenceError("Could not retrieve complaints from Supabase.") from exc


def get_all_complaints_for_matching(limit: int = 500) -> list[dict[str, Any]]:
    mode = storage_mode()
    if mode == "sqlite":
        with _connection() as connection:
            rows = connection.execute(
                "SELECT * FROM complaints ORDER BY created_at DESC LIMIT ?", (limit,)
            ).fetchall()
        return [_decode_sqlite_row(row) for row in rows]
    try:
        response = (
            _client()
            .table(COMPLAINTS_TABLE)
            .select("*")
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
        return [_as_record(item) for item in response.data or []]
    except Exception as exc:
        raise PersistenceError("Could not retrieve complaints for duplicate checking.") from exc


def get_complaint_by_id(complaint_id: UUID) -> dict[str, Any] | None:
    mode = storage_mode()
    if mode == "sqlite":
        with _connection() as connection:
            row = connection.execute(
                "SELECT * FROM complaints WHERE id = ?", (str(complaint_id),)
            ).fetchone()
        return _decode_sqlite_row(row) if row else None
    try:
        response = (
            _client()
            .table(COMPLAINTS_TABLE)
            .select("*")
            .eq("id", str(complaint_id))
            .maybe_single()
            .execute()
        )
        return _as_record(response.data) if response and response.data else None
    except Exception as exc:
        raise PersistenceError("Could not retrieve complaint from Supabase.") from exc


def update_complaint(complaint_id: UUID, changes: dict[str, Any]) -> dict[str, Any] | None:
    mode = storage_mode()
    if mode == "sqlite":
        if not changes:
            return get_complaint_by_id(complaint_id)
        assignments = []
        values = []
        for key, value in changes.items():
            if key == "possible_duplicates":
                value = json.dumps(value)
            assignments.append(f"{key} = ?")
            values.append(value)
        values.append(str(complaint_id))
        with _connection() as connection:
            connection.execute(
                f"UPDATE complaints SET {', '.join(assignments)} WHERE id = ?", values
            )
        return get_complaint_by_id(complaint_id)
    try:
        response = (
            _client()
            .table(COMPLAINTS_TABLE)
            .update(changes)
            .eq("id", str(complaint_id))
            .execute()
        )
        return _as_record(response.data[0]) if response.data else None
    except Exception as exc:
        raise PersistenceError("Could not update complaint in Supabase.") from exc


def dashboard_records() -> list[dict[str, Any]]:
    mode = storage_mode()
    if mode == "sqlite":
        with _connection() as connection:
            rows = connection.execute("SELECT status, issue_type FROM complaints").fetchall()
        return [dict(row) for row in rows]
    try:
        response = _client().table(COMPLAINTS_TABLE).select("status,issue_type").execute()
        return [_as_record(item) for item in response.data or []]
    except Exception as exc:
        raise PersistenceError("Could not retrieve dashboard statistics.") from exc


def upload_image(image_id: UUID, image_bytes: bytes, mime_type: str) -> str:
    extension = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}[mime_type]
    path = f"{image_id}.{extension}"
    if storage_mode() == "sqlite":
        upload_dir = local_upload_directory()
        try:
            upload_dir.mkdir(parents=True, exist_ok=True)
            (upload_dir / path).write_bytes(image_bytes)
            return f"/uploads/{path}"
        except OSError as exc:
            raise PersistenceError("Could not save complaint image locally.") from exc

    try:
        bucket = _client().storage.from_(IMAGE_BUCKET)
        bucket.upload(
            path,
            image_bytes,
            file_options={"content-type": mime_type, "upsert": "false"},
        )
        return f"storage://{path}"
    except Exception as exc:
        raise PersistenceError("Could not upload complaint image to Supabase Storage.") from exc


def resolve_image_url(image_url: str | None, public_base_url: str) -> str | None:
    if not image_url:
        return None
    if image_url.startswith("/uploads/"):
        return f"{public_base_url.rstrip('/')}{image_url}"
    if image_url.startswith("storage://"):
        path = image_url[len("storage://") :]
        try:
            signed = _client().storage.from_(IMAGE_BUCKET).create_signed_url(path, 60 * 60)
            signed_url = signed.get("signedURL") or signed.get("signedUrl")
            if not signed_url:
                raise PersistenceError("Supabase returned no signed image URL.")
            return signed_url
        except PersistenceError:
            raise
        except Exception as exc:
            raise PersistenceError("Could not create a temporary image access URL.") from exc
    return image_url


def delete_image(image_id: UUID, mime_type: str) -> None:
    extension = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}[mime_type]
    path = f"{image_id}.{extension}"
    mode = storage_mode()
    if mode == "sqlite":
        image_path = local_upload_directory() / path
        try:
            if image_path.exists():
                image_path.unlink()
        except OSError as exc:
            raise PersistenceError("Could not remove the local complaint image.") from exc
        return
    if mode != "supabase":
        return
    try:
        _client().storage.from_(IMAGE_BUCKET).remove([path])
    except Exception as exc:
        raise PersistenceError("Could not remove the uploaded complaint image.") from exc
