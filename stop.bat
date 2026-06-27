@echo off
title RAG App Stopper

echo Stopping RAG servers...

taskkill /FI "WINDOWTITLE eq RAG Backend*" /T /F > nul 2>&1
taskkill /FI "WINDOWTITLE eq RAG Frontend*" /T /F > nul 2>&1

echo Killing any remaining processes on port 8000 and 5173...

for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":8000 "') do taskkill /PID %%a /F > nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5173 "') do taskkill /PID %%a /F > nul 2>&1

echo.
echo All servers stopped.
echo.
set /p RESET="Do you want to clear all uploaded documents (fresh start)? [y/N]: "
if /i "%RESET%"=="y" (
    echo Deleting chroma_db...
    rmdir /s /q "D:\RAG_example\backend\chroma_db" > nul 2>&1
    rmdir /s /q "D:\RAG_example\backend\uploads" > nul 2>&1
    echo Done. All documents cleared.
) else (
    echo Documents kept. Your uploaded files are still indexed.
)
echo.
pause
