# Legal Document Assistant

A production-ready, full-stack AI-powered legal documentation assistant. Upload English legal documents (PDF or DOCX) and receive structured legal insights.

## Architecture

```
Upload Document → Express Backend → Extract Text → FastAPI → Placeholder AI → JSON → React Dashboard
```

The system is modular by design. When you integrate your fine-tuned **Qwen 2.5 1.5B Legal LLM**, only `ai-service/legal_llm.py` needs to change.

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| Frontend | React (Vite), Tailwind CSS, Axios |
| Backend | Node.js, Express.js, MongoDB |
| AI Service | Python, FastAPI |
| Document Processing | pdf-parse, mammoth |

## Project Structure

```
legal-document-assistant/
├── frontend/          # React UI
├── backend/           # Express API server
├── ai-service/        # FastAPI AI microservice
└── README.md
```

## Prerequisites

- **Node.js** 18+
- **Python** 3.10+
- **MongoDB** (local or Atlas)

## Quick Start

### 1. AI Service (FastAPI)

```bash
cd ai-service
python -m venv venv

# Windows
venv\Scripts\activate

# macOS/Linux
source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### 2. Backend (Express)

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

Ensure MongoDB is running at `mongodb://localhost:27017`.

### 3. Frontend (React)

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open **http://localhost:5173** in your browser.

## API Endpoints

### Backend (port 5000)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check (MongoDB + AI service status) |
| POST | `/upload` | Upload PDF/DOCX, extract text, analyze |
| GET | `/upload/:id` | Retrieve previous analysis by document ID |

### AI Service (port 8000)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Service health check |
| POST | `/analyze` | Analyze preprocessed legal text |

## Environment Variables

### Frontend (`frontend/.env`)

```
VITE_API_URL=http://localhost:5000
```

### Backend (`backend/.env`)

```
PORT=5000
MONGODB_URI=mongodb://localhost:27017/legal_document_assistant
AI_SERVICE_URL=http://localhost:8000
MAX_FILE_SIZE_MB=10
ALLOWED_ORIGINS=http://localhost:5173
```

### AI Service (`ai-service/.env`)

```
AI_SERVICE_HOST=0.0.0.0
AI_SERVICE_PORT=8000
LOG_LEVEL=INFO
ALLOWED_ORIGINS=http://localhost:5000,http://localhost:5173
```

## Integrating Qwen 2.5 1.5B Legal LLM

After fine-tuning in Google Colab, replace the placeholder in `ai-service/legal_llm.py`:

```python
def analyze_document(text: str) -> AnalysisResponse:
    preprocessed = preprocess_document(text)
    clean_text = preprocessed["clean_text"]

    # Load your fine-tuned model
    # model_output = qwen_model.generate(clean_text)

    return AnalysisResponse(
        summary=model_output["summary"],
        keyFacts=model_output["keyFacts"],
        clauses=model_output["clauses"],
        rights=model_output["rights"],
        dates=model_output["dates"],
        legalPhrases=model_output["legalPhrases"],
        risks=model_output["risks"],
    )
```

No frontend or backend changes are required.

## Analysis Output

The dashboard displays:

- **Document Summary** — Concise overview
- **Key Facts** — Important factual statements
- **Important Clauses** — Section and clause references
- **Rights & Obligations** — Party duties and entitlements
- **Important Dates** — Extracted date references
- **Legal Phrases** — Notable legal language
- **Risk Analysis** — Potential risk indicators

## License

MIT
