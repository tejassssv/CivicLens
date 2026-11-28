"""Supabase persistence for CivicLens. Uses the service-role key from the environment."""

import os
from typing import Any

from dotenv import load_dotenv
from supabase import Client, create_client

from schemas import CivicReportCreate

_client: Client | None = None
EMBEDDING_DIMENSIONS = 1536


def get_supabase() -> Client:
    global _client
    if _client is not None:
        return _client
    load_dotenv()
    url = os.environ.get("SUPABASE_URL", "").strip()
    key = os.environ.get("SUPABASE_KEY", "").strip()
    if not url or not key:
        raise RuntimeError("SUPABASE_URL and SUPABASE_KEY must be set. SUPABASE_KEY is the service-role key.")
    _client = create_client(url, key)
    return _client


def _vector_literal(values: list[float]) -> str:
    if len(values) != EMBEDDING_DIMENSIONS:
        raise ValueError(f"embedding must have {EMBEDDING_DIMENSIONS} dimensions")
    return "[" + ",".join(format(value, ".8f") for value in values) + "]"


def create_civic_report(report: CivicReportCreate) -> dict[str, Any]:
    """Insert an open report. The database webhook triages it after insert."""
    payload = {
        "reporter_id": report.reporter_id,
        "title": report.title,
        "description": report.description,
        "category": report.category,
        "status": "open",
        "location": f"SRID=4326;POINT({report.longitude} {report.latitude})",
        "media_urls": report.media_urls,
    }
    response = get_supabase().table("civic_reports").insert(payload).execute()
    rows = response.data or []
    if not rows:
        raise RuntimeError("Supabase did not return the inserted civic report")
    return rows[0]


def match_nearby_reports(
    embedding: list[float],
    latitude: float,
    longitude: float,
    radius_m: float = 200,
    match_count: int = 10,
    similarity_threshold: float = 0.82,
    exclude_id: str | None = None,
) -> list[dict[str, Any]]:
    """Call match_nearby_reports. Results are review flags, not merged reports."""
    response = (
        get_supabase()
        .rpc(
            "match_nearby_reports",
            {
                "query_embedding": _vector_literal(embedding),
                "query_lat": latitude,
                "query_lng": longitude,
                "match_radius_m": radius_m,
                "match_count": match_count,
                "similarity_threshold": similarity_threshold,
                "exclude_id": exclude_id,
            },
        )
        .execute()
    )
    return list(response.data or [])
