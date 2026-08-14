"""Pydantic schemas for the Legal Document AI Service."""

from pydantic import BaseModel, Field


class AnalyzeRequest(BaseModel):
    """Request body for document analysis."""

    text: str = Field(..., min_length=1, description="Cleaned legal document text")
    document_id: str | None = Field(None, description="Optional document identifier")


class AnalysisResponse(BaseModel):
    """Structured legal analysis response returned to Express backend."""

    summary: str
    keyFacts: list[str]
    clauses: list[str]
    rights: list[str]
    dates: list[str]
    legalPhrases: list[str]
    risks: list[str]


class HealthResponse(BaseModel):
    """Health check response."""

    status: str
