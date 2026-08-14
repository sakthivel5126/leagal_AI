"""Utility functions for the AI service."""

import logging
import re
from io import BytesIO

import pdfplumber

logger = logging.getLogger(__name__)


def setup_logging(level: str = "INFO") -> None:
    """Configure application logging."""
    logging.basicConfig(
        level=getattr(logging, level.upper(), logging.INFO),
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    )


def truncate_text(text: str, max_length: int = 500) -> str:
    """Truncate text for logging without exposing full documents."""
    cleaned = text.strip()
    if len(cleaned) <= max_length:
        return cleaned
    return f"{cleaned[:max_length]}..."


def extract_text_from_pdf_bytes(pdf_bytes: bytes) -> str:
    """
    Extract text from a PDF byte buffer using pdfplumber.

    Available for future direct PDF ingestion into the AI service.
    Currently the Express backend handles PDF extraction via pdf-parse.
    """
    pages: list[str] = []
    with pdfplumber.open(BytesIO(pdf_bytes)) as pdf:
        for page in pdf.pages:
            page_text = page.extract_text()
            if page_text:
                pages.append(page_text)
    return "\n".join(pages)


def extract_json_block(raw_output: str) -> str:
    """
    Extract a JSON object from model-generated text.

    Used when integrating Qwen — the model may wrap JSON in markdown fences.
    """
    fenced = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", raw_output, re.DOTALL)
    if fenced:
        return fenced.group(1)

    brace = re.search(r"\{.*\}", raw_output, re.DOTALL)
    if brace:
        return brace.group(0)

    raise ValueError("No JSON object found in model output")
