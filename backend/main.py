import hmac
import logging
import os
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID, uuid4

from fastapi import FastAPI, File, Header, HTTPException, Query, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import ValidationError
from starlette.datastructures import UploadFile as StarletteUploadFile

from . import ai_analysis, database
from .duplicate_detection import find_possible_duplicates
from .priority import calculate_priority
from .schemas import (
    ComplaintAnalysis,
    ComplaintListResponse,
    ComplaintResponse,
    ComplaintStatus,
    ComplaintSubmission,
    ComplaintUpdate,
    DashboardStats,
    IssueType,
)

logger = logging.getLogger(__name__)
app = FastAPI(title="CivicLens API", version="0.2.0")

_default_origins = ["http://localhost:5173", "http://127.0.0.1:5173"]
_configured_origins = [
    origin.strip().rstrip("/")
    for origin in os.getenv("FRONTEND_URL", "").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(dict.fromkeys(_default_origins + _configured_origins)),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["*"],
)

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_IMAGE_SIZE = 5 * 1024 * 1024
@app.get("/")
def home():
    return {"message": "CivicLens API is running"}


@app.get("/health")
def health():
    try:
        mode = database.check_storage()
    except database.PersistenceConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except database.PersistenceError as exc:
        _handle_persistence_error(exc)
    return {
        "status": "healthy",
        "storage": mode,
        "ai_analysis": "configured" if ai_analysis.is_configured() else "not_configured",
    }


def _validate_image_bytes(image_bytes: bytes, mime_type: str | None) -> str:
    if mime_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=415,
            detail="Unsupported image type. Use JPEG, PNG, or WebP.",
        )
    if not image_bytes:
        raise HTTPException(status_code=400, detail="The uploaded image is empty.")
    if len(image_bytes) > MAX_IMAGE_SIZE:
        raise HTTPException(status_code=413, detail="Image exceeds the 5 MB limit.")

    signatures = {
        "image/jpeg": image_bytes.startswith(b"\xff\xd8\xff"),
        "image/png": image_bytes.startswith(b"\x89PNG\r\n\x1a\n"),
        "image/webp": (
            len(image_bytes) >= 12
            and image_bytes[:4] == b"RIFF"
            and image_bytes[8:12] == b"WEBP"
        ),
    }
    if not signatures[mime_type]:
        raise HTTPException(
            status_code=415,
            detail="The image contents do not match the declared image type.",
        )
    return mime_type


async def _read_image(image: StarletteUploadFile) -> tuple[bytes, str]:
    mime_type = image.content_type
    image_bytes = await image.read(MAX_IMAGE_SIZE + 1)
    return image_bytes, _validate_image_bytes(image_bytes, mime_type)


def _handle_persistence_error(exc: Exception) -> None:
    logger.exception("CivicLens persistence operation failed.", exc_info=exc)
    raise HTTPException(
        status_code=503,
        detail="The complaint service is temporarily unavailable.",
    ) from exc


def _require_admin(x_admin_key: str | None) -> None:
    configured_key = os.getenv("ADMIN_API_KEY")
    if not configured_key or configured_key.casefold().startswith("replace_"):
        raise HTTPException(
            status_code=503,
            detail="Admin updates are disabled until ADMIN_API_KEY is configured.",
        )
    if not x_admin_key or not hmac.compare_digest(x_admin_key, configured_key):
        raise HTTPException(status_code=401, detail="A valid X-Admin-Key is required.")


def _priority_for(record: dict) -> float:
    created_at = record["created_at"]
    if isinstance(created_at, str):
        created_at = datetime.fromisoformat(created_at.replace("Z", "+00:00"))
    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=timezone.utc)
    waiting_hours = max(
        0.0,
        (datetime.now(timezone.utc) - created_at.astimezone(timezone.utc)).total_seconds()
        / 3600,
    )
    return calculate_priority(
        record["severity"],
        record["safety_risk"],
        record["confirmation_count"],
        waiting_hours,
    )


def _response_model(record: dict, public_base_url: str) -> ComplaintResponse:
    response_record = dict(record)
    response_record.pop("user_id", None)
    response_record["priority_score"] = _priority_for(record)
    try:
        response_record["image_url"] = database.resolve_image_url(
            record.get("image_url"), public_base_url
        )
    except database.PersistenceError as exc:
        _handle_persistence_error(exc)
    return ComplaintResponse.model_validate(response_record)


def _validation_error(exc: ValidationError) -> RequestValidationError:
    return RequestValidationError(exc.errors())


async def _parse_complaint_submission(
    request: Request,
) -> tuple[ComplaintSubmission, StarletteUploadFile | None]:
    content_type = request.headers.get("content-type", "").casefold()
    try:
        if content_type.startswith("multipart/form-data"):
            content_length = request.headers.get("content-length")
            if content_length and int(content_length) > MAX_IMAGE_SIZE + 65536:
                raise HTTPException(status_code=413, detail="Image exceeds the 5 MB limit.")
            form = await request.form(max_files=1, max_fields=20)
            image = form.get("image")
            if image is not None and not isinstance(image, StarletteUploadFile):
                raise HTTPException(status_code=422, detail="'image' must be a file upload.")
            values = {key: value for key, value in form.multi_items() if key != "image"}
            return ComplaintSubmission.model_validate(values), image
        if content_type.startswith("application/json"):
            payload = await request.json()
            return ComplaintSubmission.model_validate(payload), None
    except ValidationError as exc:
        raise _validation_error(exc) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid request body.") from exc

    raise HTTPException(
        status_code=415,
        detail="Submit JSON or multipart/form-data with complaint fields.",
    )


@app.post("/analyze", response_model=ComplaintAnalysis)
async def analyze(image: UploadFile = File(...)):
    try:
        image_bytes, mime_type = await _read_image(image)
        try:
            return await ai_analysis.analyze_civic_image(image_bytes, mime_type)
        except ai_analysis.AIAnalysisNotConfigured as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except ai_analysis.AIAnalysisUnavailable as exc:
            raise HTTPException(status_code=502, detail=str(exc)) from exc
        except Exception as exc:
            logger.exception("Gemini analysis request failed.")
            raise HTTPException(
                status_code=502,
                detail="Gemini image analysis failed. Please try again.",
            ) from exc
    finally:
        await image.close()


@app.post(
    "/complaints",
    response_model=ComplaintResponse,
    status_code=201,
    openapi_extra={
        "requestBody": {
            "required": True,
            "content": {
                "application/json": {
                    "schema": {
                        "type": "object",
                        "required": ["latitude", "longitude"],
                        "properties": {
                            "latitude": {"type": "number", "minimum": -90, "maximum": 90},
                            "longitude": {"type": "number", "minimum": -180, "maximum": 180},
                            "issue_type": {"type": "string"},
                            "description": {"type": "string"},
                            "severity": {"type": "string", "enum": ["Low", "Medium", "High", "Unknown"]},
                            "confidence": {"type": "number", "minimum": 0, "maximum": 1},
                            "safety_risk": {"type": "number", "minimum": 0, "maximum": 100},
                        },
                    }
                },
                "multipart/form-data": {
                    "schema": {
                        "type": "object",
                        "required": ["latitude", "longitude"],
                        "properties": {
                            "latitude": {"type": "number"},
                            "longitude": {"type": "number"},
                            "issue_type": {"type": "string"},
                            "description": {"type": "string"},
                            "severity": {"type": "string"},
                            "confidence": {"type": "number"},
                            "safety_risk": {"type": "number"},
                            "image": {"type": "string", "format": "binary"},
                        },
                    }
                },
            },
        }
    },
)
async def create_complaint(request: Request):
    submission, image = await _parse_complaint_submission(request)
    image_bytes = None
    mime_type = None
    if image is not None:
        try:
            image_bytes, mime_type = await _read_image(image)
        finally:
            await image.close()

    issue_type = submission.issue_type
    description = submission.description
    severity = submission.severity
    confidence = submission.confidence
    recommended_action = None

    if (
        image_bytes is not None
        and mime_type is not None
        and ai_analysis.is_configured()
        and (issue_type is None or description is None)
    ):
        try:
            analysis = await ai_analysis.analyze_civic_image(image_bytes, mime_type)
        except ai_analysis.AIAnalysisNotConfigured as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except ai_analysis.AIAnalysisUnavailable as exc:
            raise HTTPException(status_code=502, detail=str(exc)) from exc
        except Exception as exc:
            logger.exception("Gemini analysis request failed during complaint submission.")
            raise HTTPException(
                status_code=502,
                detail="Gemini image analysis failed; the complaint was not saved.",
            ) from exc
        issue_type = issue_type or analysis.issue_type
        description = description or analysis.description
        if "severity" not in submission.model_fields_set:
            severity = analysis.severity
        if "confidence" not in submission.model_fields_set:
            confidence = analysis.confidence
        recommended_action = analysis.recommended_action

    if issue_type is None or description is None:
        if image_bytes is not None and not ai_analysis.is_configured():
            raise HTTPException(
                status_code=503,
                detail="Set GEMINI_API_KEY or provide issue_type and description.",
            )
        raise HTTPException(
            status_code=422,
            detail="Provide issue_type and description, or upload an image with Gemini configured.",
        )

    complaint_id = uuid4()
    now = datetime.now(timezone.utc).isoformat()
    record = {
        "id": str(complaint_id),
        "issue_type": issue_type,
        "description": description,
        "latitude": submission.latitude,
        "longitude": submission.longitude,
        "severity": severity,
        "confidence": confidence,
        "safety_risk": submission.safety_risk,
        "confirmation_count": 0,
        "priority_score": 0.0,
        "status": "Submitted",
        "image_url": None,
        "recommended_action": recommended_action,
        "possible_duplicates": [],
        "created_at": now,
        "updated_at": now,
    }
    record["priority_score"] = _priority_for(record)
    image_uploaded = False
    try:
        existing = database.get_all_complaints_for_matching()
        duplicate_candidates = find_possible_duplicates(record, existing)
        record["possible_duplicates"] = [candidate["id"] for candidate in duplicate_candidates]
        if image_bytes is not None and mime_type is not None:
            record["image_url"] = database.upload_image(complaint_id, image_bytes, mime_type)
            image_uploaded = True
        saved = database.create_complaint(record)
    except database.PersistenceConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except database.PersistenceError as exc:
        if image_uploaded and mime_type is not None:
            try:
                database.delete_image(complaint_id, mime_type)
            except database.PersistenceError:
                logger.exception("Could not clean up an image after complaint save failed.")
        _handle_persistence_error(exc)

    public_base_url = os.getenv("PUBLIC_API_URL", str(request.base_url).rstrip("/"))
    return _response_model(saved, public_base_url)


@app.get("/complaints", response_model=ComplaintListResponse)
def get_complaints(
    request: Request,
    status: ComplaintStatus | None = Query(default=None),
    issue_type: IssueType | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    try:
        records, total = database.get_complaints(
            status=status,
            issue_type=issue_type,
            limit=limit,
            offset=offset,
        )
    except (database.PersistenceError, database.PersistenceConfigurationError) as exc:
        _handle_persistence_error(exc)

    public_base_url = os.getenv("PUBLIC_API_URL", str(request.base_url).rstrip("/"))
    return ComplaintListResponse(
        items=[_response_model(record, public_base_url) for record in records],
        total=total,
        limit=limit,
        offset=offset,
    )


@app.get("/complaints/{complaint_id}", response_model=ComplaintResponse)
def get_complaint(complaint_id: UUID, request: Request):
    try:
        complaint = database.get_complaint_by_id(complaint_id)
    except (database.PersistenceError, database.PersistenceConfigurationError) as exc:
        _handle_persistence_error(exc)
    if complaint is None:
        raise HTTPException(status_code=404, detail="Complaint not found.")

    public_base_url = os.getenv("PUBLIC_API_URL", str(request.base_url).rstrip("/"))
    return _response_model(complaint, public_base_url)


@app.patch("/complaints/{complaint_id}", response_model=ComplaintResponse)
def update_complaint(
    complaint_id: UUID,
    payload: ComplaintUpdate,
    request: Request,
    x_admin_key: str | None = Header(default=None),
):
    _require_admin(x_admin_key)
    changes = {
        key: value
        for key, value in payload.model_dump(exclude_unset=True).items()
        if value is not None
    }
    changes["updated_at"] = datetime.now(timezone.utc).isoformat()
    try:
        existing = database.get_complaint_by_id(complaint_id)
        if existing is None:
            raise HTTPException(status_code=404, detail="Complaint not found.")
        updated_record = {**existing, **changes}
        changes["priority_score"] = _priority_for(updated_record)
        complaint = database.update_complaint(complaint_id, changes)
    except (database.PersistenceError, database.PersistenceConfigurationError) as exc:
        _handle_persistence_error(exc)
    if complaint is None:
        raise HTTPException(status_code=404, detail="Complaint not found.")

    public_base_url = os.getenv("PUBLIC_API_URL", str(request.base_url).rstrip("/"))
    return _response_model(complaint, public_base_url)


@app.get("/dashboard/stats", response_model=DashboardStats)
def get_dashboard_stats():
    try:
        records = database.dashboard_records()
    except (database.PersistenceError, database.PersistenceConfigurationError) as exc:
        _handle_persistence_error(exc)

    counts = {
        "Submitted": 0,
        "Acknowledged": 0,
        "In Review": 0,
        "In Progress": 0,
        "Resolved": 0,
        "Rejected": 0,
    }
    by_issue_type: dict[str, int] = {}
    for record in records:
        status = record["status"]
        counts[status] = counts.get(status, 0) + 1
        issue_type = record["issue_type"]
        by_issue_type[issue_type] = by_issue_type.get(issue_type, 0) + 1

    return DashboardStats(
        total=len(records),
        submitted=counts["Submitted"],
        acknowledged=counts["Acknowledged"],
        in_review=counts["In Review"],
        in_progress=counts["In Progress"],
        resolved=counts["Resolved"],
        rejected=counts["Rejected"],
        by_issue_type=by_issue_type,
    )


@app.get("/uploads/{filename}")
def get_local_image(filename: str):
    try:
        if database.storage_mode() != "sqlite":
            raise HTTPException(status_code=404, detail="Image not found.")
    except database.PersistenceConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    if not filename or Path(filename).name != filename:
        raise HTTPException(status_code=404, detail="Image not found.")
    try:
        UUID(Path(filename).stem)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail="Image not found.") from exc
    image_path = database.local_upload_directory() / filename
    if not image_path.is_file():
        raise HTTPException(status_code=404, detail="Image not found.")
    media_type = {
        ".jpg": "image/jpeg",
        ".png": "image/png",
        ".webp": "image/webp",
    }.get(image_path.suffix.casefold())
    if media_type is None:
        raise HTTPException(status_code=404, detail="Image not found.")
    return FileResponse(image_path, media_type=media_type)
