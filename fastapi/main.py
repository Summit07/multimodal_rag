"""FastAPI Backend for Multimodal Document RAG Assistant.

Provides REST APIs for the Next.js frontend to interact with document indexing,
vector storage, chunk exploration, PCA embeddings, chat QA, and retrieval diagnostics.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path
from typing import Any

from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import numpy as np

# Ensure root directory is in sys.path
ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from module.chunker import find_overlap
from module.document_loader import DocumentLoadError, validate_upload
from module.document_registry import STATUS_INDEXED
from module.indexing_pipeline import STAGES
from module.openai_client import OpenAIServiceError, call_with_retries
from module.retrieval import format_citation, keyword_search
from module.services import AppServices, build_services
from module.vector_store import VectorStoreError
from config.settings import (
    ConfigError,
    SUPPORTED_EXTENSIONS,
    load_settings,
    validate_chunk_settings,
    validate_top_k,
)

app = FastAPI(
    title="VPro Smart Document RAG API",
    description="Backend API for Document Ingestion, ChromaDB Vector Store, Semantic Search & RAG",
    version="1.0.0",
)

# Enable CORS for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global services singleton
_services: AppServices | None = None


def get_services() -> AppServices:
    global _services
    if _services is None:
        try:
            _services = build_services(load_settings())
        except Exception as exc:
            # Fall back to building services with loaded settings even if OpenAI key is invalid
            _services = build_services(load_settings())
    return _services


def reload_services() -> AppServices:
    global _services
    _services = build_services(load_settings())
    return _services


# -----------------------------------------------------------------------------
# Request & Response Schemas
# -----------------------------------------------------------------------------
class ChatRequest(BaseModel):
    question: str
    top_k: int = 5
    min_similarity: float | None = None


class RetrievalDiagnoseRequest(BaseModel):
    question: str
    top_k: int = 5
    min_similarity: float | None = None


class RebuildRequest(BaseModel):
    chunk_size: int
    chunk_overlap: int


# -----------------------------------------------------------------------------
# Endpoints
# -----------------------------------------------------------------------------

@app.get("/api/health")
@app.get("/api/status")
def get_status():
    """System health check and configuration overview."""
    services = get_services()
    settings = services.settings
    total_records = services.store.count()
    validation_problems = services.settings.validate()

    return {
        "status": "healthy",
        "openai_ready": services.openai_ready,
        "openai_error": services.openai_error,
        "records_count": total_records,
        "embedding_model": settings.embedding_model,
        "chat_model": settings.chat_model,
        "chunk_size": settings.chunk_size,
        "chunk_overlap": settings.chunk_overlap,
        "top_k": settings.top_k,
        "max_upload_size_mb": settings.max_upload_size_mb,
        "collection_name": services.store.collection_name,
        "distance_metric": services.store.distance_metric,
        "validation_problems": validation_problems,
    }


@app.get("/api/dashboard")
def get_dashboard():
    """Metrics and indexed documents table for Overview page."""
    services = get_services()
    services.sync_registry()
    documents = services.registry.list_documents()
    indexed = [d for d in documents if d.get("status") == STATUS_INDEXED]
    total_records = services.store.count()

    return {
        "metrics": {
            "documents_indexed": len(indexed),
            "documents_total": len(documents),
            "chunks_total": sum(d.get("chunk_count", 0) for d in indexed),
            "embeddings_total": sum(d.get("embedding_count", 0) for d in indexed),
            "chroma_records": total_records,
            "last_indexed_at": services.registry.last_indexed_at,
            "embedding_model": services.settings.embedding_model,
            "collection_name": services.settings.chroma_collection_name,
        },
        "openai_ready": services.openai_ready,
        "openai_error": services.openai_error,
        "documents": [
            {
                "document_id": d.get("document_id"),
                "filename": d.get("filename"),
                "document_type": (d.get("document_type") or "").upper(),
                "status": d.get("status"),
                "chunk_count": d.get("chunk_count", 0),
                "units": d.get("units") or {},
                "embedding_model": d.get("embedding_model", ""),
                "indexed_at": d.get("indexed_at"),
                "file_hash": d.get("file_hash"),
            }
            for d in documents
        ],
    }


@app.post("/api/upload")
async def upload_documents(
    files: list[UploadFile] = File(...),
    chunk_size: int = Form(800),
    chunk_overlap: int = Form(100),
    force: bool = Form(False),
):
    """Upload documents and run the indexing pipeline."""
    services = get_services()
    if not services.openai_ready:
        raise HTTPException(
            status_code=400,
            detail="OpenAI is not configured. Please set OPENAI_API_KEY in .env before indexing.",
        )

    try:
        validate_chunk_settings(chunk_size, chunk_overlap)
    except ConfigError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    reports = []
    for file in files:
        contents = await file.read()
        try:
            validate_upload(file.filename, len(contents), services.settings.max_upload_bytes)
        except DocumentLoadError as exc:
            reports.append(
                {
                    "filename": file.filename,
                    "status": "failed",
                    "document_id": None,
                    "message": str(exc),
                    "warnings": [str(exc)],
                    "units": {},
                    "sections": 0,
                    "chunks": 0,
                    "embeddings": 0,
                    "dimension": None,
                    "stored_records": 0,
                    "seconds": 0.0,
                    "stages": [],
                }
            )
            continue

        report = services.pipeline.index_file(
            file.filename,
            contents,
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            force=force,
        )
        reports.append(report.to_dict())

    services.sync_registry()
    return {"reports": reports}


@app.get("/api/pipeline/totals")
def get_pipeline_totals():
    """Aggregated indexing pipeline stage statistics."""
    services = get_services()
    documents = [d for d in services.registry.list_documents() if d.get("stages")]
    indexed = [d for d in documents if d.get("status") == STATUS_INDEXED]

    totals = {
        "upload": len(indexed),
        "extract": sum(
            d.get("units", {}).get("pages", 0)
            + d.get("units", {}).get("worksheets", 0)
            + d.get("units", {}).get("sections", 0)
            for d in indexed
        ),
        "clean": sum(d.get("section_count", 0) for d in indexed),
        "chunk": sum(d.get("chunk_count", 0) for d in indexed),
        "embed": sum(d.get("embedding_count", 0) for d in indexed),
        "store": services.store.count(),
    }
    outputs = {
        "upload": f"{len(indexed)} file(s)",
        "extract": "pages + worksheets + sections",
        "clean": "cleaned sections / rows",
        "chunk": "chunks",
        "embed": f"vectors ({services.settings.embedding_model})",
        "store": f"records in '{services.store.collection_name}'",
    }
    stage_list = [
        {
            "key": k,
            "name": next((name for key, name, _ in STAGES if key == k), k.capitalize()),
            "status": "done" if totals[k] > 0 else "pending",
            "count": totals[k],
            "output": outputs[k],
        }
        for k in ["upload", "extract", "clean", "chunk", "embed", "store"]
    ]

    return {
        "indexed_count": len(indexed),
        "stages": stage_list,
        "documents": documents,
    }


@app.get("/api/pipeline/trace/{document_id}")
def get_pipeline_trace(document_id: str):
    """Detailed pipeline trace for a single document."""
    services = get_services()
    docs = [d for d in services.registry.list_documents() if d.get("document_id") == document_id]
    if not docs:
        raise HTTPException(status_code=404, detail="Document not found.")

    doc = docs[0]
    trace = services.registry.load_trace(document_id)
    records = services.store.get_records(where={"document_id": document_id}, include_embeddings=True)
    records.sort(key=lambda r: r.metadata.get("chunk_index", 0))

    formatted_records = [
        {
            "chunk_id": r.chunk_id,
            "text": r.text,
            "metadata": r.metadata,
            "embedding": r.embedding[:10] if r.embedding else [],
            "embedding_length": len(r.embedding) if r.embedding else 0,
        }
        for r in records
    ]

    return {
        "document": doc,
        "trace": trace,
        "records": formatted_records,
    }


@app.get("/api/chunks")
def get_chunks(
    files: list[str] = Query(None),
    types: list[str] = Query(None),
    search: str = Query(None),
    page: int = Query(None),
    sheet: str = Query(None),
):
    """Browse, filter, and inspect chunks with previous/next overlap info."""
    services = get_services()
    traces = []
    for doc in services.registry.list_documents():
        t = services.registry.load_trace(doc["document_id"])
        if t and "chunks" in t:
            traces.append((doc, t))

    all_chunks = []
    doc_chunks_map: dict[str, list[dict]] = {}

    for doc, t in traces:
        c_list = t["chunks"]
        doc_chunks_map[doc["document_id"]] = c_list
        for c in c_list:
            all_chunks.append(c)

    all_files = sorted({c["source_file"] for c in all_chunks})
    all_types = sorted({c["document_type"] for c in all_chunks})
    all_pages = sorted({c["page_number"] for c in all_chunks if c.get("page_number") is not None})
    all_sheets = sorted({c["sheet_name"] for c in all_chunks if c.get("sheet_name")})

    # Apply filters
    def matches(c: dict) -> bool:
        if files and c["source_file"] not in files:
            return False
        if types and c["document_type"] not in types:
            return False
        if page is not None and c.get("page_number") != page:
            return False
        if sheet and c.get("sheet_name") != sheet:
            return False
        if search and search.lower() not in c["text"].lower():
            return False
        return True

    filtered = [c for c in all_chunks if matches(c)]

    # Attach overlap info
    enriched_filtered = []
    for c in filtered:
        doc_chunks = doc_chunks_map.get(c["document_id"], [])
        idx = c["chunk_index"]
        prev_chunk = doc_chunks[idx - 1] if idx > 0 and idx - 1 < len(doc_chunks) else None
        next_chunk = doc_chunks[idx + 1] if idx + 1 < len(doc_chunks) else None

        prefix = find_overlap(prev_chunk["text"], c["text"]) if prev_chunk else ""
        suffix = find_overlap(c["text"], next_chunk["text"]) if next_chunk else ""

        enriched_filtered.append({
            **c,
            "overlap_prefix": prefix,
            "overlap_suffix": suffix,
            "has_prev": prev_chunk is not None,
            "has_next": next_chunk is not None,
            "citation": format_citation(c),
        })

    return {
        "total_all": len(all_chunks),
        "total_filtered": len(filtered),
        "chunks": enriched_filtered,
        "available_files": all_files,
        "available_types": all_types,
        "available_pages": all_pages,
        "available_sheets": all_sheets,
    }


@app.get("/api/embeddings/summary")
def get_embeddings_summary():
    """Summary of vector records in ChromaDB."""
    services = get_services()
    records = services.store.get_records(include_embeddings=True)
    records_with_emb = [r for r in records if r.embedding]

    dim = len(records_with_emb[0].embedding) if records_with_emb else None
    model = (
        records_with_emb[0].metadata.get("embedding_model")
        if records_with_emb
        else services.store.stored_embedding_model or services.settings.embedding_model
    )
    files = sorted({r.metadata.get("source_file", "?") for r in records})

    return {
        "stored_vectors": len(records_with_emb),
        "dimension": dim,
        "embedding_model": model,
        "files": files,
        "openai_ready": services.openai_ready,
    }


@app.get("/api/embeddings/pca")
def get_embeddings_pca(question: str = Query(None)):
    """Compute 2D PCA map for all chunks, optionally projecting a question."""
    services = get_services()
    records = services.store.get_records(include_embeddings=True)
    records = [r for r in records if r.embedding]

    if len(records) < 3:
        return {
            "error": "At least 3 stored chunks are needed for PCA projection.",
            "points": [],
            "question_point": None,
        }

    from sklearn.decomposition import PCA

    matrix = np.array([r.embedding for r in records])
    pca = PCA(n_components=2, random_state=0)
    coords = pca.fit_transform(matrix)

    points = []
    for i, r in enumerate(records):
        points.append({
            "x": float(coords[i, 0]),
            "y": float(coords[i, 1]),
            "source": r.metadata.get("source_file", "?"),
            "chunk_id": r.chunk_id,
            "chunk_index": r.metadata.get("chunk_index", 0),
            "preview": r.text[:120].replace("\n", " "),
            "citation": format_citation(r.metadata),
        })

    question_point = None
    if question and question.strip():
        if services.embedder:
            try:
                q_vec = np.array([services.embedder.embed_query(question.strip())])
                q_coords = pca.transform(q_vec)
                question_point = {
                    "x": float(q_coords[0, 0]),
                    "y": float(q_coords[0, 1]),
                    "text": question.strip(),
                }
            except Exception as exc:
                question_point = {"error": str(exc)}

    return {
        "points": points,
        "question_point": question_point,
    }


@app.get("/api/embeddings/vector")
def get_single_vector(source_file: str = Query(...), chunk_index: int = Query(0)):
    """Inspect full vector details of a specific chunk."""
    services = get_services()
    records = services.store.get_records(
        where={"source_file": source_file},
        include_embeddings=True,
    )
    records = [r for r in records if r.embedding]
    records.sort(key=lambda r: r.metadata.get("chunk_index", 0))

    if not records or chunk_index >= len(records):
        raise HTTPException(status_code=404, detail="Chunk not found.")

    r = records[chunk_index]
    vec = np.array(r.embedding)

    return {
        "chunk_id": r.chunk_id,
        "text": r.text,
        "metadata": r.metadata,
        "dimension": len(vec),
        "l2_norm": float(np.linalg.norm(vec)),
        "min_value": float(vec.min()),
        "max_value": float(vec.max()),
        "first_10": [round(float(x), 5) for x in vec[:10]],
        "full_vector": [float(x) for x in vec],
        "total_chunks_in_file": len(records),
    }


@app.get("/api/database/records")
def get_database_records(
    document_id: str = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
):
    """Browse stored records with pagination and metadata."""
    services = get_services()
    store = services.store
    where = {"document_id": document_id} if document_id and document_id != "all" else None

    matching_count = len(store.get_records(where=where)) if where else store.count()
    offset = (page - 1) * page_size
    records = store.get_records(where=where, limit=page_size, offset=offset, include_embeddings=True)

    all_meta = store.get_records()
    sources = sorted({(r.metadata.get("source_file", "?"), r.metadata.get("document_id", "?")) for r in all_meta})

    return {
        "total_records": matching_count,
        "collection_total": store.count(),
        "page": page,
        "page_size": page_size,
        "collection_name": store.collection_name,
        "distance_metric": store.distance_metric,
        "stored_embedding_model": store.stored_embedding_model,
        "stored_dimension": store.stored_dimension,
        "persist_directory": str(store.persist_directory),
        "sources": [{"name": name, "document_id": doc_id} for name, doc_id in sources],
        "records": [
            {
                "chunk_id": r.chunk_id,
                "text": r.text,
                "metadata": r.metadata,
                "embedding_preview": [round(x, 4) for x in r.embedding[:8]] if r.embedding else [],
                "dimension": len(r.embedding) if r.embedding else 0,
            }
            for r in records
        ],
    }


@app.delete("/api/database/document/{document_id}")
def delete_document(document_id: str):
    """Delete a single document and all its chunks/vectors."""
    services = get_services()
    try:
        removed_count = services.pipeline.delete_document(document_id)
        services.sync_registry()
        return {"deleted": True, "removed_records": removed_count}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to delete document: {exc}")


@app.delete("/api/database/all")
def delete_all_database():
    """Clear all records from ChromaDB and registry."""
    services = get_services()
    try:
        services.store.reset_collection()
        for doc in services.registry.list_documents():
            services.registry.remove(doc["document_id"])
        services.sync_registry()
        return {"deleted": True, "message": "All database records have been deleted."}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to reset database: {exc}")


@app.post("/api/chat")
def ask_chat(req: ChatRequest):
    """Answer questions grounded in indexed documents with citations."""
    services = get_services()
    if not services.openai_ready:
        raise HTTPException(status_code=400, detail="OpenAI is not configured.")
    if services.store.count() == 0:
        raise HTTPException(status_code=400, detail="No documents indexed yet.")

    try:
        validate_top_k(req.top_k)
    except ConfigError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    try:
        result = services.rag.ask(
            req.question,
            top_k=req.top_k,
            min_similarity=req.min_similarity,
        )

        formatted_citations = [
            {
                "label": citation.label,
                "chunk_id": citation.chunk.chunk_id,
                "text": citation.chunk.text,
                "metadata": citation.chunk.metadata,
                "citation": format_citation(citation.chunk.metadata),
                "similarity": citation.chunk.similarity,
                "distance": citation.chunk.distance,
            }
            for citation in result.citations
        ]

        retrieved_list = [
            {
                "rank": c.rank,
                "chunk_id": c.chunk_id,
                "text": c.text,
                "metadata": c.metadata,
                "citation": format_citation(c.metadata),
                "similarity": c.similarity,
                "distance": c.distance,
                "keyword_overlap": c.keyword_overlap,
                "below_threshold": c in (result.retrieval.filtered_out if result.retrieval else []),
            }
            for c in (result.retrieval.chunks + result.retrieval.filtered_out)
        ] if result.retrieval else []

        return {
            "question": req.question,
            "answer": result.answer,
            "grounded": result.grounded,
            "citations": formatted_citations,
            "diagnostics": result.retrieval.diagnostics if result.retrieval else [],
            "retrieved_chunks": retrieved_list,
        }
    except (OpenAIServiceError, VectorStoreError, ValueError) as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/api/retrieval/diagnose")
def diagnose_retrieval(req: RetrievalDiagnoseRequest):
    """Diagnose semantic retrieval and compare with keyword search."""
    services = get_services()
    if not services.openai_ready:
        raise HTTPException(status_code=400, detail="OpenAI is not configured.")
    if services.store.count() == 0:
        raise HTTPException(status_code=400, detail="No documents indexed yet.")

    try:
        result = services.retriever.retrieve(
            req.question,
            top_k=req.top_k,
            min_similarity=req.min_similarity,
        )

        chunks_data = [
            {
                "rank": c.rank,
                "chunk_id": c.chunk_id,
                "text": c.text,
                "metadata": c.metadata,
                "citation": format_citation(c.metadata),
                "distance": round(c.distance, 4),
                "similarity": round(c.similarity, 4) if c.similarity is not None else None,
                "keyword_overlap": c.keyword_overlap,
                "sent_to_llm": c in result.chunks,
            }
            for c in sorted(result.chunks + result.filtered_out, key=lambda c: c.rank)
        ]

        keyword_hits = keyword_search(services.store, req.question, req.top_k)
        semantic_ids = {c.chunk_id for c in result.chunks}

        keyword_data = [
            {
                "keyword_matches": hits,
                "chunk_id": cid,
                "text": text,
                "metadata": meta,
                "citation": format_citation(meta),
                "in_semantic_search": cid in semantic_ids,
            }
            for hits, cid, text, meta in keyword_hits
        ]

        return {
            "query": {
                "question": result.question,
                "embedding_model": result.embedding_model,
                "query_dimension": result.query_dimension,
                "top_k": result.top_k,
                "metric": result.metric,
                "passed_threshold": len(result.chunks),
                "filtered_out": len(result.filtered_out),
            },
            "diagnostics": result.diagnostics,
            "retrieved_chunks": chunks_data,
            "keyword_hits": keyword_data,
        }
    except (OpenAIServiceError, VectorStoreError, ValueError) as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/api/settings")
def get_settings():
    """Application configuration and validation status."""
    services = get_services()
    settings = services.settings
    stored_model = services.store.stored_embedding_model

    return {
        "summary": settings.public_summary(),
        "problems": settings.validate(),
        "has_api_key": settings.has_api_key,
        "embedding_model": settings.embedding_model,
        "chat_model": settings.chat_model,
        "stored_embedding_model": stored_model,
        "model_mismatch": bool(stored_model and stored_model != settings.embedding_model and services.store.count() > 0),
        "chunk_size": settings.chunk_size,
        "chunk_overlap": settings.chunk_overlap,
        "top_k": settings.top_k,
    }


@app.post("/api/settings/test-connection")
def test_openai_connection():
    """Verify OpenAI API key and model availability."""
    services = get_services()
    if not services.openai_ready:
        raise HTTPException(status_code=400, detail="OpenAI API key is missing or invalid.")

    client = services.rag.client
    results = {}
    for label, model in [
        ("embedding_model", services.settings.embedding_model),
        ("chat_model", services.settings.chat_model),
    ]:
        try:
            call_with_retries(lambda m=model: client.models.retrieve(m), model=model, max_attempts=2)
            results[label] = {"model": model, "ok": True, "message": f"{model} is available."}
        except OpenAIServiceError as exc:
            results[label] = {"model": model, "ok": False, "message": str(exc)}

    return {"results": results}


@app.post("/api/settings/rebuild")
def rebuild_index(req: RebuildRequest):
    """Rebuild all collections with current settings."""
    services = get_services()
    if not services.openai_ready:
        raise HTTPException(status_code=400, detail="OpenAI is not configured.")

    try:
        validate_chunk_settings(req.chunk_size, req.chunk_overlap)
    except ConfigError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    reports = services.pipeline.rebuild_all(req.chunk_size, req.chunk_overlap)
    ok = bool(reports and all(r.status == "indexed" for r in reports))
    services.sync_registry()

    return {
        "success": ok,
        "reports": [r.to_dict() for r in reports],
        "message": "Rebuild complete." if ok else "Rebuild failed; previous index preserved.",
    }


@app.post("/api/settings/reload")
def reload_app_services():
    """Reload services from environment."""
    try:
        reload_services()
        return {"reloaded": True, "message": "Services reloaded from environment."}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Reload failed: {exc}")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("fastapi.main:app", host="0.0.0.0", port=8000, reload=True)

