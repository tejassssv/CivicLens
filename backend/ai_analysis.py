"""Gemini image analysis integration. Implement after setting GEMINI_API_KEY.

Return validated structured fields; treat model output as an estimate requiring
human review. Never infer exact location or claim a definitive safety assessment
from an image alone.
"""

async def analyze_civic_image(image_bytes: bytes, mime_type: str) -> dict:
    raise NotImplementedError("Gemini image analysis is not implemented yet")
