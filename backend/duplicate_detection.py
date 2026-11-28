"""Flag possible duplicate reports. Never merges them."""

from typing import Any


def find_possible_duplicates(new_report: dict, existing_reports: list[dict] | None = None) -> list[dict[str, Any]]:
    """Return nearby semantic matches for human review.

    Matching runs in Postgres through match_nearby_reports. `existing_reports`
    is accepted so older callers keep working; the database result is the one that counts.
    """
    del existing_reports
    embedding = new_report.get("embedding")
    latitude = new_report.get("latitude", new_report.get("lat"))
    longitude = new_report.get("longitude", new_report.get("lng"))
    if not embedding or latitude is None or longitude is None:
        return []

    from database import match_nearby_reports

    matches = match_nearby_reports(
        embedding=list(embedding),
        latitude=float(latitude),
        longitude=float(longitude),
        radius_m=float(new_report.get("radius_m", 200)),
        match_count=int(new_report.get("match_count", 10)),
        similarity_threshold=float(new_report.get("similarity_threshold", 0.82)),
        exclude_id=new_report.get("id"),
    )
    return [{**match, "requires_review": True, "auto_merge": False} for match in matches]
