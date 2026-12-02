"""Pydantic schemas for the Legal Document AI Service."""

from pydantic import BaseModel, Field


class MatchedAct(BaseModel):
    """Relevant Indian Act / statutory section matched from the legal corpus."""

    actName: str
    section: str
    excerpt: str
    score: float = 0.0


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
    matchedActs: list[MatchedAct] = Field(default_factory=list)
    wordCount: int = 0
    sentenceCount: int = 0


class HealthResponse(BaseModel):
    """Health check response."""

    status: str
    actsIndexed: int = 0
