"""
Legal Document AI Service — FastAPI Application.

Receives preprocessed document text from the Express backend
and returns structured legal analysis.

Start with:
    uvicorn main:app --reload --port 8000
"""

import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from legal_llm import analyze_document, model_loaded, model_load_error
from schemas import AnalysisResponse, AnalyzeRequest, HealthResponse
from utils import setup_logging, truncate_text

SERVICE_NAME = "legal-document-ai-service"
SERVICE_VERSION = "1.0.0"

# CORS — allow React frontend and Express backend
ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://localhost:5000",
]

# Track service readiness separately from model_loaded so health checks
# can distinguish "still warming up" from "model failed to load".
_service_ready = False


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application startup and shutdown lifecycle."""
    global _service_ready
    setup_logging("INFO")
    logger = logging.getLogger(__name__)
    logger.info("%s v%s starting up", SERVICE_NAME, SERVICE_VERSION)

    # model_loaded is set synchronously during legal_llm import.
    # Log the outcome so startup failures are obvious in the console.
    if model_loaded:
        logger.info("Model loaded successfully — service is ready.")
        _service_ready = True
    else:
        logger.error(
            "Model failed to load at startup: %s. "
            "Requests to /analyze will return 503 until the service is restarted.",
            model_load_error,
        )
        # Still mark ready=False so /health reports the problem.
        _service_ready = False

    yield
    logger.info("%s shutting down", SERVICE_NAME)


app = FastAPI(
    title="Legal Document AI Service",
    description="AI-powered legal document analysis (Qwen 2.5 1.5B + LoRA)",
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
    """Catch unhandled exceptions and return structured error response."""
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"error": "Internal server error", "detail": str(exc)},
    )


@app.get("/health", response_model=HealthResponse, tags=["Health"])
async def health_check() -> HealthResponse:
    """
    Service health check endpoint.

    Returns status='healthy' only when the model is loaded and ready.
    Returns status='unavailable' with a detail message when the model
    failed to load so the backend can surface a clear error.
    """
    if not _service_ready:
        return JSONResponse(
            status_code=503,
            content={
                "status": "unavailable",
                "detail": f"Model not loaded: {model_load_error}",
            },
        )
    return HealthResponse(status="healthy")


@app.post("/analyze", response_model=AnalysisResponse, tags=["Analysis"])
async def analyze_legal_document(request: AnalyzeRequest) -> AnalysisResponse:
    """
    Analyze a legal document and return structured insights.

    Input:  { "text": "..." }
    Output: Structured JSON with summary, dates, keyFacts, clauses, risks.

    The heavy LLM inference is offloaded to a thread pool so the async
    event loop (and /health checks) remain responsive during generation.
    """
    if not request.text or not request.text.strip():
        raise HTTPException(status_code=400, detail="Document text cannot be empty")

    if not model_loaded:
        raise HTTPException(
            status_code=503,
            detail=f"AI model is not available: {model_load_error}. "
                   "Please restart the AI service.",
        )

    logger.info("Analyze request received — offloading inference to thread pool")
    logger.debug("Text preview: %s", truncate_text(request.text))

    loop = asyncio.get_event_loop()
    try:
        # Run the blocking LLM inference in a thread pool executor so the
        # event loop is NOT blocked. This allows /health and other requests
        # to be served concurrently while inference is in progress.
        result = await loop.run_in_executor(None, analyze_document, request.text)
        logger.info("Analysis completed successfully")
        return result
    except ValueError as exc:
        logger.warning("Validation error during analysis: %s", exc)
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Analysis failed")
        raise HTTPException(status_code=500, detail="Document analysis failed") from exc


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=False)
