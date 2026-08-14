"""
Text preprocessing pipeline for legal documents.

Prepares raw extracted text before LLM analysis.
Uses NLTK for sentence segmentation and spaCy for tokenization when available.
"""

import logging
import re
from typing import TypedDict

import nltk
import numpy as np

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# NLTK data — auto-download on first run so uvicorn starts without manual setup
# ---------------------------------------------------------------------------
for resource in ("punkt", "punkt_tab"):
    try:
        nltk.data.find(f"tokenizers/{resource}")
    except LookupError:
        nltk.download(resource, quiet=True)

# ---------------------------------------------------------------------------
# spaCy model — optional; falls back to regex tokenization if not installed
# Install with: python -m spacy download en_core_web_sm
# ---------------------------------------------------------------------------
_nlp = None
try:
    import spacy

    try:
        _nlp = spacy.load("en_core_web_sm")
        logger.info("spaCy model 'en_core_web_sm' loaded")
    except OSError:
        logger.warning(
            "spaCy model not found. Run: python -m spacy download en_core_web_sm"
        )
except ImportError:
    logger.warning("spaCy not installed; using regex tokenization fallback")


class PreprocessedDocument(TypedDict):
    """Structured output from the preprocessing pipeline."""

    clean_text: str
    sentences: list[str]
    tokens: list[str]
    word_count: int
    sentence_count: int


def clean_text(text: str) -> str:
    """
    Clean raw legal document text.

    - Normalize line endings
    - Remove control characters
    - Standardize smart quotes and dashes
    """
    cleaned = text.replace("\r\n", "\n").replace("\r", "\n")
    cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", cleaned)
    cleaned = cleaned.replace("“", '"').replace("”", '"')
    cleaned = cleaned.replace("‘", "'").replace("’", "'")
    cleaned = cleaned.replace("—", "-").replace("–", "-")
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned


def normalize_spaces(text: str) -> str:
    """Collapse multiple whitespace characters into single spaces."""
    return re.sub(r"\s+", " ", text).strip()


def sentence_segmentation(text: str) -> list[str]:
    """
    Split text into sentences using NLTK Punkt tokenizer.

    Falls back to regex splitting if NLTK segmentation fails.
    """
    if not text.strip():
        return []

    try:
        sentences = nltk.sent_tokenize(text)
    except Exception as exc:
        logger.warning("NLTK sentence segmentation failed: %s", exc)
        sentences = re.split(r"(?<=[.!?])\s+(?=[A-Z\"'])", text)

    return [normalize_spaces(s) for s in sentences if s.strip()]


def tokenize(text: str) -> list[str]:
    """
    Tokenize text into word tokens.

    Uses spaCy when the en_core_web_sm model is available;
    otherwise falls back to regex-based tokenization.
    """
    if not text.strip():
        return []

    if _nlp is not None:
        doc = _nlp(text)
        return [token.text.lower() for token in doc if not token.is_space]

    # Regex fallback — preserves legal references and section numbers
    return re.findall(r"\b[\w'-]+\b|\d+\.\d+|\d+", text.lower())


def preprocess_document(text: str) -> PreprocessedDocument:
    """
    Full preprocessing pipeline for legal document text.

    Pipeline:
        1. clean_text()
        2. normalize_spaces()
        3. sentence_segmentation()
        4. tokenize()
    """
    if not text or not text.strip():
        raise ValueError("Document text is empty after extraction")

    cleaned = clean_text(text)
    normalized = normalize_spaces(cleaned)
    sentences = sentence_segmentation(normalized)
    tokens = tokenize(normalized)

    # numpy used for basic text statistics (useful before Qwen inference)
    word_count = int(np.count_nonzero(np.array(tokens))) if tokens else len(tokens)

    return PreprocessedDocument(
        clean_text=normalized,
        sentences=sentences,
        tokens=tokens,
        word_count=word_count,
        sentence_count=len(sentences),
    )
