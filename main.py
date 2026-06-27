import os
import uuid
import logging
from pathlib import Path
from typing import List

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from openai import OpenAI
import chromadb
import pypdf
import docx
import pptx
import pandas as pd

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

EMBED_MODEL = "text-embedding-3-small"
CHAT_MODEL = "gpt-4o"
EMBED_DIM = 1536  # text-embedding-3-small output size

app = FastAPI(title="RAG Pipeline API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_openai_client = None
_chroma_client = None
_collection = None


def get_openai() -> OpenAI:
    global _openai_client
    if _openai_client is None:
        _openai_client = OpenAI()  # reads OPENAI_API_KEY from env
    return _openai_client


def get_collection():
    global _chroma_client, _collection
    if _collection is None:
        _chroma_client = chromadb.PersistentClient(path="chroma_db")
        _collection = _chroma_client.get_or_create_collection(
            name="documents",
            metadata={"hnsw:space": "cosine"},
        )
    return _collection


def embed(texts: List[str]) -> List[List[float]]:
    client = get_openai()
    response = client.embeddings.create(model=EMBED_MODEL, input=texts)
    return [item.embedding for item in response.data]


def extract_text(file_path: Path) -> str:
    suffix = file_path.suffix.lower()

    if suffix == ".pdf":
        reader = pypdf.PdfReader(str(file_path))
        return "\n".join(page.extract_text() or "" for page in reader.pages)

    if suffix in (".docx", ".doc"):
        doc = docx.Document(str(file_path))
        return "\n".join(p.text for p in doc.paragraphs)

    if suffix in (".pptx", ".ppt"):
        prs = pptx.Presentation(str(file_path))
        texts = []
        for slide in prs.slides:
            for shape in slide.shapes:
                if hasattr(shape, "text"):
                    texts.append(shape.text)
        return "\n".join(texts)

    if suffix == ".csv":
        df = pd.read_csv(str(file_path))
        return df.to_string(index=False)

    if suffix in (".xlsx", ".xls"):
        df = pd.read_excel(str(file_path))
        return df.to_string(index=False)

    try:
        return file_path.read_text(encoding="utf-8", errors="ignore")
    except Exception:
        return ""


def chunk_text(text: str, chunk_size: int = 800, overlap: int = 100) -> List[str]:
    words = text.split()
    if not words:
        return []
    chunks = []
    start = 0
    while start < len(words):
        end = min(start + chunk_size, len(words))
        chunk = " ".join(words[start:end])
        if chunk.strip():
            chunks.append(chunk)
        if end == len(words):
            break
        start += chunk_size - overlap
    return chunks


class AskRequest(BaseModel):
    question: str
    top_k: int = 5


@app.post("/upload")
async def upload_files(files: List[UploadFile] = File(...)):
    results = []

    for file in files:
        doc_id = str(uuid.uuid4())
        file_path = UPLOAD_DIR / f"{doc_id}-{file.filename}"

        content = await file.read()
        file_path.write_bytes(content)

        text = extract_text(file_path)

        if not text.strip():
            results.append({"filename": file.filename, "status": "warning", "message": "No text extracted", "chunks": 0})
            continue

        chunks = chunk_text(text)

        if not chunks:
            results.append({"filename": file.filename, "status": "warning", "message": "No readable content", "chunks": 0})
            continue

        embeddings = embed(chunks)

        collection = get_collection()
        collection.add(
            ids=[f"{doc_id}-chunk-{i}" for i in range(len(chunks))],
            embeddings=embeddings,
            documents=chunks,
            metadatas=[{"filename": file.filename, "doc_id": doc_id, "chunk_index": i} for i in range(len(chunks))],
        )

        logger.info(f"Indexed {file.filename}: {len(chunks)} chunks")
        results.append({"filename": file.filename, "status": "success", "doc_id": doc_id, "chunks": len(chunks)})

    return {"success": True, "files": results}


@app.post("/ask")
async def ask_question(request: AskRequest):
    question = request.question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Question cannot be empty")

    collection = get_collection()

    if collection.count() == 0:
        raise HTTPException(status_code=400, detail="No documents uploaded yet. Please upload files first.")

    question_embedding = embed([question])[0]

    results = collection.query(
        query_embeddings=[question_embedding],
        n_results=min(request.top_k, collection.count()),
        include=["documents", "metadatas"],
    )

    chunks = results["documents"][0]
    metadatas = results["metadatas"][0]

    context = "\n\n---\n\n".join(
        f"[Source: {m.get('filename', 'Unknown')}]\n{chunk}"
        for chunk, m in zip(chunks, metadatas)
    )

    client = get_openai()
    response = client.chat.completions.create(
        model=CHAT_MODEL,
        messages=[
            {
                "role": "system",
                "content": "You are a helpful assistant that answers questions based on provided document context. Answer using ONLY the context given. If the context doesn't contain the answer, say so clearly.",
            },
            {
                "role": "user",
                "content": f"Context:\n{context}\n\nQuestion: {question}",
            },
        ],
        max_tokens=2048,
    )

    return {
        "answer": response.choices[0].message.content,
        "sources": list({m.get("filename", "Unknown") for m in metadatas}),
        "chunks_used": len(chunks),
    }


@app.get("/documents")
async def list_documents():
    collection = get_collection()
    if collection.count() == 0:
        return {"documents": [], "total_chunks": 0}

    all_meta = collection.get(include=["metadatas"])["metadatas"]
    docs: dict = {}
    for m in all_meta:
        did = m.get("doc_id")
        if did not in docs:
            docs[did] = {"doc_id": did, "filename": m.get("filename"), "chunks": 0}
        docs[did]["chunks"] += 1

    return {"documents": list(docs.values()), "total_chunks": collection.count()}


@app.delete("/documents/{doc_id}")
async def delete_document(doc_id: str):
    collection = get_collection()
    result = collection.get(where={"doc_id": doc_id})
    if not result["ids"]:
        raise HTTPException(status_code=404, detail="Document not found")
    collection.delete(ids=result["ids"])
    return {"success": True, "deleted_chunks": len(result["ids"])}


@app.get("/health")
async def health():
    return {"status": "ok", "total_chunks": get_collection().count()}
