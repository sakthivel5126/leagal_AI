# Legal AI — Deployment & Hardware Guide

## Hardware Requirements
- **Full Qwen 2.5 1.5B + LoRA Mode**:
  - **GPU (Recommended)**: NVIDIA GPU with >= 6 GB VRAM (FP16).
  - **CPU Fallback**: >= 8 GB RAM (FP32; slower inference).
- **Lightweight RAG Fallback Mode** (`LIGHTWEIGHT_MODE=true`):
  - **CPU**: Any modern dual-core CPU, >= 2 GB RAM. Skips downloading/loading the 3 GB base Qwen weights and uses Indian Acts RAG + deterministic clause/risk extraction.

## Running Locally

### 1. AI Service (FastAPI)
```bash
cd legal-document-assistant/ai-service
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
# Optional for low-resource machines:
set LIGHTWEIGHT_MODE=true
uvicorn main:app --host 0.0.0.0 --port 8000
```

### 2. Backend (Express)
```bash
cd legal-document-assistant/backend
cp .env.example .env
npm install
npm start
```

### 3. Frontend (React + Vite)
```bash
cd legal-document-assistant/frontend
cp .env.example .env
npm install
npm run dev
```

## Legal Disclaimer
This software provides automated informational analysis and statutory retrieval only. It does **not** constitute legal advice.
