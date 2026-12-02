# Legal Document Assistant

A complete full-stack AI-powered legal documentation assistant using **Qwen 2.5 1.5B + LoRA** and **Indian Legal Acts RAG** (`DOCUMENTS/acts_csv.csv`). Upload English legal documents (**PDF, DOCX, or TXT**) or paste contract text directly to get structured legal insights and matched statutory sections.

## Architecture

```
React UI (5173) → Express Backend (5000) → FastAPI AI Service (8000)
                        │                         ├── Qwen 2.5 1.5B + LoRA (GPU/CPU)
                        │                         └── Indian Acts Corpus RAG (acts_csv.csv)
                        └── MongoDB (or automatic local JSON fallback)
```

## Quick Start (Windows)

Run all 3 services in one command from `legal-document-assistant/`:

```powershell
.\start-all.ps1
```

Or start each service manually:

1. **AI Service (port 8000)**
   ```powershell
   cd ai-service
   .\venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000
   ```
2. **Express Backend (port 5000)**
   ```powershell
   cd backend
   npm start
   ```
   *(Connects to MongoDB if running at `mongodb://localhost:27017/legal_document_assistant`, or automatically falls back to `backend/data/documents.json`.)*
3. **React Frontend (port 5173)**
   ```powershell
   cd frontend
   npm run dev
   ```

Open **http://localhost:5173** in your browser.

## API Endpoints

### Backend (`http://localhost:5000`)
- `GET /health` — Backend, storage mode (`mongodb` or `fallback-json`), and AI service readiness
- `GET /upload` — List recently analyzed documents
- `POST /upload` — Upload PDF, DOCX, or TXT document for analysis
- `POST /upload/text` — Analyze pasted legal text directly
- `GET /upload/:id` — Retrieve a stored document analysis
- `DELETE /upload/:id` — Remove a document from history
- `GET /acts/search?q=...` — Search Indian statutory Acts & sections

### AI Service (`http://localhost:8000`)
- `GET /health` — Model readiness & count of indexed statutory sections
- `POST /analyze` — Run Qwen 2.5 LoRA legal extraction + Acts RAG matching
- `GET /acts/search?q=...` — Direct search across `DOCUMENTS/acts_csv.csv`
