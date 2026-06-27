# RAG Pipeline — Document Q&A App

A full-stack **Retrieval-Augmented Generation (RAG)** application that lets you upload any document and ask questions about it. Powered by **OpenAI** embeddings + GPT-4o and a **React** frontend.

---

## Features

- Upload any file — PDF, DOCX, PPTX, TXT, CSV, XLSX, and more
- Drag & drop or browse file upload with real-time progress
- Automatic text extraction from all supported formats
- Semantic search across all uploaded documents
- GPT-4o powered answers with source attribution
- Persistent vector database — documents survive restarts
- One-click start and stop scripts

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite |
| Backend | Python, FastAPI, Uvicorn |
| Embeddings | OpenAI `text-embedding-3-small` |
| LLM | OpenAI `gpt-4o` |
| Vector Store | ChromaDB (persistent, local) |
| File Parsing | pypdf, python-docx, python-pptx, pandas |

---

## Project Structure

```
RAG_example/
├── main.py              # FastAPI backend — upload, embed, query
├── requirements.txt     # Python dependencies
├── start.bat            # One-click launcher (backend + frontend)
├── stop.bat             # One-click stopper + optional DB reset
├── .env.example         # Environment variable template
├── uploads/             # Saved uploaded files (git-ignored)
├── chroma_db/           # Persistent vector store (git-ignored)
└── src/
    ├── App.jsx          # Root component
    ├── FileUpload.jsx   # Drag & drop upload UI
    ├── ChatBox.jsx      # Q&A chat interface
    └── App.css          # All styles
```

---

## Prerequisites

- Node.js 18+
- Python 3.10+
- OpenAI API key set as `OPENAI_API_KEY` environment variable

---

## Installation

```bash
# Install Python dependencies
pip install -r requirements.txt

# Install Node dependencies
npm install
```

---

## Running the App

**Double-click `start.bat`** — starts both servers and opens the browser automatically.

Or manually:

```bash
# Terminal 1 — Backend
uvicorn main:app --reload --port 8000

# Terminal 2 — Frontend
npm run dev
```

Open `http://localhost:5173`

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/upload` | Upload one or more files for indexing |
| `POST` | `/ask` | Ask a question against indexed documents |
| `GET` | `/documents` | List all indexed documents |
| `DELETE` | `/documents/{doc_id}` | Remove a document from the index |
| `GET` | `/health` | Health check |

### POST /upload

```json
// Request: multipart/form-data with files[]
// Response:
{
  "success": true,
  "files": [
    { "filename": "report.pdf", "status": "success", "chunks": 42 }
  ]
}
```

### POST /ask

```json
// Request:
{ "question": "What is the main topic?", "top_k": 5 }

// Response:
{
  "answer": "The document discusses...",
  "sources": ["report.pdf"],
  "chunks_used": 5
}
```

---

## How It Works

1. **Upload** — File is saved to `uploads/` and text is extracted
2. **Chunk** — Text is split into 800-word overlapping chunks
3. **Embed** — Each chunk is embedded using `text-embedding-3-small`
4. **Store** — Embeddings stored in ChromaDB with metadata
5. **Query** — Question is embedded and matched against stored chunks via cosine similarity
6. **Answer** — Top matching chunks are sent to GPT-4o as context, which generates the final answer

---

## Stopping & Resetting

**Double-click `stop.bat`** — stops both servers and optionally clears all indexed documents.

To manually clear the vector database:
```bash
rmdir /s /q chroma_db
```

---

## Environment Variables

Copy `.env.example` to `.env` and fill in your key:

```
OPENAI_API_KEY=sk-...
```
