# Launches AI Service (8000), Express Backend (5000), and React Frontend (5173)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting Legal Document Assistant services..." -ForegroundColor Cyan

Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\ai-service'; & '.\venv\Scripts\python.exe' -m uvicorn main:app --host 0.0.0.0 --port 8000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; npm start"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm run dev"

Write-Host "Services launching:" -ForegroundColor Green
Write-Host "  Frontend:   http://localhost:5173"
Write-Host "  Backend:    http://localhost:5000/health"
Write-Host "  AI Service: http://localhost:8000/health"
