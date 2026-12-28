# Legal AI — AI-Powered Legal Document Assistant (`leagal_AI`)

**[Live demo](https://legalai-sv.vercel.app)** (lightweight mode)

> An end-to-end AI legal document analysis platform powered by a fine-tuned **Qwen 2.5 1.5B + LoRA** model and an **Indian Statutory Acts Retrieval (RAG)** engine over 35,892 indexed legal sections.

## Overview

**Legal AI** enables individuals, students, and legal teams to upload English legal documents (**PDF, DOCX, or TXT**) or paste raw contract text and immediately receive structured legal insights—including a concise summary, key facts, important clauses, rights & obligations, critical dates, legal phrases, risk indicators, and automatically matched Indian statutory Acts & sections.

## Key Features

- **Fine-Tuned Legal LLM (`legal-qwen-lora/`):** Uses `Qwen/Qwen2.5-1.5B-Instruct` with a custom LoRA adapter (`PEFT`) for structured JSON legal extraction on GPU (CUDA) or CPU.
- **Indian Legal Acts RAG (`DOCUMENTS/acts_csv.csv`):** Indexes 35,892 sections from Indian Acts & judgments to surface relevant statutory references alongside every analyzed document, plus an interactive **Search Indian Acts** modal in the UI.
- **Multi-Format Input:** Supports drag-and-drop **PDF**, **DOCX**, and **TXT** uploads, direct **Paste Text**, and a 1-click **Sample Legal Contract**.
- **Resilient Persistence:** Uses **MongoDB** when available and seamlessly falls back to a persistent local JSON store (`backend/data/documents.json`) so the app works out-of-the-box without external database setup.
- **Document History & Export:** View or delete past analyses, copy summaries, export full analysis reports as JSON, or print/save as PDF.

## Architecture

```
React + Tailwind UI (http://localhost:5173)
        │
        ▼
Express.js API Server (http://localhost:5000)
   ├── Text Extraction (pdf-parse, mammoth, UTF-8 TXT)
   ├── Persistence (MongoDB / automatic local JSON fallback)
   └── Proxy to FastAPI AI Service (http://localhost:8000)
          ├── Preprocessing (NLTK / regex fallback + smart head/tail sampling)
          ├── Qwen 2.5 1.5B + LoRA Inference
          └── Indian Statutory Acts Index (35,892 sections)
```

## Repository Structure

```
leagal_AI/
├── legal-document-assistant/
│   ├── frontend/          # React (Vite) + Tailwind CSS web dashboard
│   ├── backend/           # Node.js + Express API server
│   ├── ai-service/        # Python FastAPI microservice (Qwen LoRA + Acts RAG)
│   ├── start-all.ps1      # One-command Windows launcher for all 3 services
│   └── README.md          # Detailed service & environment documentation
├── legal-qwen-lora/       # Fine-tuned Qwen 2.5 1.5B LoRA adapter & tokenizer
├── legal-qwen-lora.zip    # Archived LoRA weights
├── DOCUMENTS/
│   └── acts_csv.csv       # Indian Supreme Court & Statutory Acts corpus (35,892 sections)
└── README.md
```

## Quick Start

### Option 1: One-Command Launch (Windows)

```powershell
cd legal-document-assistant
.\start-all.ps1
```

### Option 2: Run Each Service Individually

1. **AI Service (Port 8000)**
   ```powershell
   cd legal-document-assistant\ai-service
   .\venv\Scripts\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000
   ```
   *(If setting up a fresh venv: `python -m venv venv`, activate it, and run `pip install -r requirements.txt` plus PyTorch/Transformers/PEFT.)*

2. **Backend API (Port 5000)**
   ```powershell
   cd legal-document-assistant\backend
   npm install
   npm start
   ```

3. **Frontend UI (Port 5173)**
   ```powershell
   cd legal-document-assistant\frontend
   npm install
   npm run dev
   ```

Open **http://localhost:5173** in your browser.

## API Reference

### Backend (`http://localhost:5000`)
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Backend, storage mode (`mongodb` / `fallback-json`), and AI readiness |
| `GET` | `/upload` | List recently analyzed documents |
| `POST` | `/upload` | Upload `.pdf`, `.docx`, or `.txt` file and run AI analysis |
| `POST` | `/upload/text` | Analyze pasted legal text directly |
| `GET` | `/upload/:id` | Retrieve a stored document analysis |
| `DELETE` | `/upload/:id` | Delete a document from history |
| `GET` | `/acts/search?q=...` | Search Indian statutory Acts & sections |

### AI Service (`http://localhost:8000`)
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Model load status & count of indexed statutory sections |
| `POST` | `/analyze` | Generate structured 7-field legal analysis + matched Acts |
| `GET` | `/acts/search?q=...` | Search `DOCUMENTS/acts_csv.csv` directly |

## Tech Stack

- **AI / ML:** Python, FastAPI, PyTorch, Hugging Face Transformers, PEFT (LoRA), Qwen 2.5 1.5B, pdfplumber, NLTK, NumPy
- **Backend:** Node.js, Express.js, Mongoose / Local JSON fallback, Multer, pdf-parse, Mammoth, Axios
- **Frontend:** React 18, Vite, Tailwind CSS, Axios

## License

MIT
