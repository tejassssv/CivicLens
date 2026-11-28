"""Structured Gemini image analysis; AI assessments always require human review."""

import json
import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import errors, types
from pydantic import ValidationError

from .schemas import ComplaintAnalysis

load_dotenv(dotenv_path=Path(__file__).resolve().with_name(".env"))

logger = logging.getLogger(__name__)
_client: genai.Client | None = None


class AIAnalysisUnavailable(RuntimeError):
    """Raised when image analysis cannot produce a validated result."""


class AIAnalysisNotConfigured(AIAnalysisUnavailable):
    """Raised when no Gemini key is configured."""


def is_configured() -> bool:
    api_key = os.getenv("GEMINI_API_KEY")
    return bool(api_key and not api_key.casefold().startswith("replace_"))


def _get_client() -> genai.Client:
    global _client
    api_key = os.getenv("GEMINI_API_KEY")
    if not is_configured():
        raise AIAnalysisNotConfigured("Gemini is not configured. Set GEMINI_API_KEY.")
    if _client is None:
        _client = genai.Client(api_key=api_key)
    return _client


async def analyze_civic_image(image_bytes: bytes, mime_type: str) -> ComplaintAnalysis:
    client = _get_client()
    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    prompt = (
        "Analyze this image for a visible civic infrastructure or sanitation issue. "
        "Return only the requested structured fields. Choose the closest supported "
        "issue type. Describe only visible evidence; do not infer an exact location, "
        "cause, or certainty. Severity is an estimate, not emergency advice. If no "
        "clear civic issue is visible, use issue_type Other, severity Unknown, and "
        "a low confidence score. recommended_action should suggest a safe, ordinary "
        "inspection or referral and must not instruct the citizen to approach danger."
    )
    try:
        response = await client.aio.models.generate_content(
            model=model,
            contents=[
                types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
                prompt,
            ],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=ComplaintAnalysis,
                temperature=0.1,
            ),
        )
        if response.parsed is not None:
            return ComplaintAnalysis.model_validate(response.parsed)
        if response.text:
            return ComplaintAnalysis.model_validate(json.loads(response.text))
        raise AIAnalysisUnavailable("Gemini returned an empty analysis.")
    except AIAnalysisUnavailable:
        raise
    except (errors.APIError, ValidationError, json.JSONDecodeError, TypeError, ValueError) as exc:
        logger.exception("Gemini image analysis failed.")
        raise AIAnalysisUnavailable("Gemini could not analyze the image.") from exc
