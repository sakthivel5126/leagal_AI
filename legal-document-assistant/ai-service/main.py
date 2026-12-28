"""
Legal Document AI Service — FastAPI Application.

Receives preprocessed document text from the Express backend
and returns structured legal analysis + matched statutory references.
"""

import asyncio
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from legal_acts_rag import acts_index
from legal_llm import (
    analyze_document,
    analyze_document_lightweight,
    answer_document_question,
    model_load_error,
    model_loaded,
)
from schemas import AnalysisResponse, AnalyzeRequest, AskRequest, AskResponse, HealthResponse
from utils import setup_logging, truncate_text

SERVICE_NAME = "legal-document-ai-service"
SERVICE_VERSION = "1.1.0"

ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:5000",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:5000",
]

_service_ready = False
_acts_count = 0


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application startup and shutdown lifecycle."""
    global _service_ready, _acts_count
    setup_logging("INFO")
    logger = logging.getLogger(__name__)
    logger.info("%s v%s starting up", SERVICE_NAME, SERVICE_VERSION)

    # Index Indian legal acts CSV in a worker thread so startup stays snappy
    loop = asyncio.get_event_loop()
    _acts_count = await loop.run_in_executor(None, acts_index.load)

    if model_loaded:
        logger.info("Model loaded successfully — service is ready (acts indexed: %d).", _acts_count)
        _service_ready = True
    else:
        logger.error("Model failed to load at startup: %s", model_load_error)
        _service_ready = False

    yield
    logger.info("%s shutting down", SERVICE_NAME)


app = FastAPI(
    title="Legal Document AI Service",
    description="AI-powered legal document analysis (Qwen 2.5 1.5B + LoRA + Statutory Acts RAG)",
    version=SERVICE_VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

logger = logging.getLogger(__name__)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"error": "Internal server error", "detail": str(exc)},
    )


@app.get("/health", response_model=HealthResponse, tags=["Health"])
async def health_check() -> HealthResponse:
    lightweight = os.environ.get("LIGHTWEIGHT_MODE", "").strip().lower() in ("1", "true", "yes")
    mode = "qwen-lora-model" if (model_loaded and not lightweight) else "lightweight-rag-fallback"
    return HealthResponse(
        status="healthy",
        actsIndexed=_acts_count,
        modelLoaded=bool(model_loaded and not lightweight),
        inferenceMode=mode,
    )


@app.post("/analyze", response_model=AnalysisResponse, tags=["Analysis"])
async def analyze_legal_document(request: AnalyzeRequest) -> AnalysisResponse:
    if not request.text or not request.text.strip():
        raise HTTPException(status_code=400, detail="Document text cannot be empty")

    lightweight = os.environ.get("LIGHTWEIGHT_MODE", "").strip().lower() in ("1", "true", "yes")
    loop = asyncio.get_event_loop()
    try:
        if model_loaded and not lightweight:
            return await loop.run_in_executor(None, analyze_document, request.text)
        return await loop.run_in_executor(None, analyze_document_lightweight, request.text)
    except ValueError as exc:
        logger.warning("Validation error during analysis: %s", exc)
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Analysis failed")
        raise HTTPException(status_code=500, detail="Document analysis failed") from exc


@app.post("/ask", response_model=AskResponse, tags=["Q&A"])
async def ask_legal_question(request: AskRequest) -> AskResponse:
    if not request.text.strip() or not request.question.strip():
        raise HTTPException(status_code=400, detail="Document text and question are required.")
    loop = asyncio.get_event_loop()
    answer, citations, mode = await loop.run_in_executor(
        None, answer_document_question, request.text, request.question
    )
    return AskResponse(answer=answer, citations=citations, inferenceMode=mode)


@app.get("/acts/search", tags=["Legal Corpus"])
async def search_legal_acts(
    q: str = Query(..., min_length=2, description="Keywords or Act name to search"),
    limit: int = Query(10, ge=1, le=25),
):
    """Search the indexed Indian Acts & Judgments corpus."""
    loop = asyncio.get_event_loop()
    results = await loop.run_in_executor(None, acts_index.search, q, limit)
    return {"query": q, "count": len(results), "results": results}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=False)
