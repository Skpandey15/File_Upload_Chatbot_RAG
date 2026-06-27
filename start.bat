@echo off
title RAG App Launcher

echo Starting RAG backend...
start "RAG Backend" cmd /k "cd /d D:\RAG_example\backend && python -m uvicorn main:app --reload --port 8000"

timeout /t 3 /nobreak > nul

echo Starting React frontend...
start "RAG Frontend" cmd /k "cd /d D:\RAG_example\frontend && npm run dev"

timeout /t 4 /nobreak > nul

echo Opening browser...
start http://localhost:5173

echo.
echo Both servers are running!
echo   Backend:  http://localhost:8000
echo   Frontend: http://localhost:5173
echo.
echo Close the two terminal windows to stop the servers.
pause
