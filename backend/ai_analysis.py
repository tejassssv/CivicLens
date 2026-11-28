"""Groq-hosted image analysis; AI assessments always require human review."""

import base64
import json
import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from groq import APIError, AsyncGroq
from pydantic import ValidationError

from .schemas import ComplaintAnalysis

load_dotenv(dotenv_path=Path(__file__).resolve().with_name(".env"))

logger = logging.getLogger(__name__)
_client: AsyncGroq | None = None


class AIAnalysisUnavailable(RuntimeError):
    """Raised when image analysis cannot produce a validated result."""


class AIAnalysisNotConfigured(AIAnalysisUnavailable):
    """Raised when no Groq API key is configured."""


def is_configured() -> bool:
    api_key = os.getenv("GROQ_API_KEY")
    return bool(api_key and not api_key.casefold().startswith("replace_"))


def _get_client() -> AsyncGroq:
    global _client
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key or api_key.casefold().startswith("replace_"):
        raise AIAnalysisNotConfigured("Groq is not configured. Set GROQ_API_KEY.")
    if _client is None:
        _client = AsyncGroq(api_key=api_key)
    return _client


async def analyze_civic_image(image_bytes: bytes, mime_type: str) -> ComplaintAnalysis:
    client = _get_client()
    model = os.getenv("GROQ_MODEL", "qwen/qwen3.8-27b")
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
    image_url = (
        f"data:{mime_type};base64,{base64.b64encode(image_bytes).decode('ascii')}"
    )
    try:
        response = await client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": prompt},
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": "Analyze the attached image."},
                        {
                            "type": "image_url",
                            "image_url": {"url": image_url},
                        },
                    ],
                },
            ],
            response_format={"type": "json_object"},
            temperature=0.1,
            max_completion_tokens=512,
        )
        if not response.choices:
            raise AIAnalysisUnavailable("Groq returned an empty analysis.")
        content = response.choices[0].message.content
        if not content:
            raise AIAnalysisUnavailable("Groq returned an empty analysis.")
        return ComplaintAnalysis.model_validate(json.loads(content))
    except AIAnalysisUnavailable:
        raise
    except (APIError, ValidationError, json.JSONDecodeError, TypeError, ValueError) as exc:
        logger.exception("Groq image analysis failed.")
        raise AIAnalysisUnavailable("Groq could not analyze the image.") from exc
