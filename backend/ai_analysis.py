"""Gemini-hosted image analysis; AI assessments always require human review."""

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
    """Raised when no Gemini API key is configured."""


def is_configured() -> bool:
    api_key = os.getenv("GEMINI_API_KEY")
    return bool(api_key and not api_key.casefold().startswith("replace_"))


def _get_client() -> genai.Client:
    global _client
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key or api_key.casefold().startswith("replace_"):
        raise AIAnalysisNotConfigured("Gemini is not configured. Set GEMINI_API_KEY.")
    if _client is None:
        _client = genai.Client(api_key=api_key)
    return _client


async def analyze_civic_image(image_bytes: bytes, mime_type: str) -> ComplaintAnalysis:
    client = _get_client()
    model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
    prompt = (
        "Analyze this image for a visible civic infrastructure or sanitation issue. "
        "Return a JSON object with exactly these fields: issue_type, description, "
        "severity, confidence, recommended_action. issue_type must be one of "
        "Pothole, Road Damage, Garbage, Garbage Accumulation, Water Leakage, "
        "Drainage Blockage, Broken Streetlight, Streetlight Failure, Damaged "
        "Infrastructure, Open Manhole, Other. severity must be Low, Medium, High, "
        "or Unknown. Describe only visible evidence; do not infer an exact location, "
        "cause, or certainty. Severity is an estimate, not emergency advice. If no "
        "clear civic issue is visible, use issue_type Other, severity Unknown, and "
        "a low confidence score. recommended_action should suggest a safe, ordinary "
        "inspection or referral and must not instruct the citizen to approach danger."
    )
    try:
        response = await client.aio.models.generate_content(
            model=model,
            contents=[
                prompt,
                types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
            ],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=ComplaintAnalysis,
                temperature=0.1,
                max_output_tokens=512,
            ),
        )
        if not response.text:
            raise AIAnalysisUnavailable("Gemini returned an empty analysis.")
        return ComplaintAnalysis.model_validate_json(response.text)
    except AIAnalysisUnavailable:
        raise
    except (errors.APIError, ValidationError, TypeError, ValueError) as exc:
        logger.exception("Gemini image analysis failed.")
        raise AIAnalysisUnavailable("Gemini could not analyze the image.") from exc
