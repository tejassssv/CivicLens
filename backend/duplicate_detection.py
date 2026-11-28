"""Flag nearby, recent, similar complaints for human review; never merge them."""

from datetime import datetime, timedelta, timezone
from difflib import SequenceMatcher
from math import asin, cos, radians, sin, sqrt
from typing import Any


_CATEGORY_ALIASES = {
    "pothole": "road damage",
    "road damage": "road damage",
    "garbage": "garbage",
    "garbage accumulation": "garbage",
    "water leak": "water leakage",
    "water leakage": "water leakage",
    "broken streetlight": "streetlight failure",
    "streetlight failure": "streetlight failure",
}


def _category(value: Any) -> str:
    normalized = str(value or "").strip().casefold()
    return _CATEGORY_ALIASES.get(normalized, normalized)


def _date(value: Any) -> datetime | None:
    if isinstance(value, datetime):
        parsed = value
    elif isinstance(value, str):
        try:
            parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return None
    else:
        return None
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def _distance_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    radius = 6_371_000
    delta_lat = radians(lat2 - lat1)
    delta_lon = radians(lon2 - lon1)
    value = (
        sin(delta_lat / 2) ** 2
        + cos(radians(lat1)) * cos(radians(lat2)) * sin(delta_lon / 2) ** 2
    )
    return radius * 2 * asin(sqrt(min(1.0, value)))


def find_possible_duplicates(
    new_report: dict[str, Any],
    existing_reports: list[dict[str, Any]],
    *,
    radius_meters: float = 500,
    time_window_days: int = 30,
    now: datetime | None = None,
) -> list[dict[str, Any]]:
    """Return candidate IDs and match evidence for recent nearby reports."""
    created_now = now or datetime.now(timezone.utc)
    if created_now.tzinfo is None:
        created_now = created_now.replace(tzinfo=timezone.utc)
    newest_allowed = created_now - timedelta(days=time_window_days)

    candidates = []
    category = _category(new_report.get("issue_type"))
    description = str(new_report.get("description") or "").casefold()
    for existing in existing_reports:
        if not existing.get("id") or str(existing["id"]) == str(new_report.get("id", "")):
            continue
        if existing.get("status") == "Rejected":
            continue

        created_at = _date(existing.get("created_at"))
        if created_at is None or created_at < newest_allowed or created_at > created_now:
            continue

        existing_category = _category(existing.get("issue_type"))
        category_similarity = SequenceMatcher(None, category, existing_category).ratio()
        if category != existing_category and category_similarity < 0.75:
            continue

        try:
            distance = _distance_meters(
                float(new_report["latitude"]),
                float(new_report["longitude"]),
                float(existing["latitude"]),
                float(existing["longitude"]),
            )
        except (KeyError, TypeError, ValueError):
            continue
        if distance > radius_meters:
            continue

        existing_description = str(existing.get("description") or "").casefold()
        description_similarity = SequenceMatcher(
            None, description, existing_description
        ).ratio()
        if description_similarity < 0.25 and distance > 100:
            continue

        candidates.append(
            {
                "id": str(existing["id"]),
                "distance_meters": round(distance, 1),
                "description_similarity": round(description_similarity, 3),
            }
        )

    candidates.sort(key=lambda candidate: candidate["distance_meters"])
    return candidates
