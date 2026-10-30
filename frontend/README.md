# Multimodal Document RAG Assistant (Frontend)

Modern Next.js 14 frontend converted from the Streamlit UI, styled with Tailwind CSS, supporting dark/light themes via `next-themes`, and integrated with the FastAPI backend.

## Architecture

- **Next.js 14 (App Router)**: Client-side interactive dashboards, viewers, chat interfaces, and diagnostics.
- **Tailwind CSS**: Responsive, clean modern design matching the original purple gradient aesthetic and design system.
- **Next Themes**: Seamless Dark Mode and Light Mode switching with system preference detection.
- **FastAPI Backend (`../fastapi/main.py`)**: Full REST API providing document ingestion, vector storage, chunk exploration, PCA embeddings, chat QA, and retrieval diagnostics.
- **ChromaDB**: Persistent vector database storage.

## Available Pages

1. **🏠 Overview (`/`)**: Headline metrics, pipeline diagram, and indexed documents list.
2. **📤 Upload Documents (`/upload`)**: Drag-and-drop document upload (PDF, Excel, Word, TXT), configurable chunk size & overlap, force re-index option, and detailed indexing summaries.
3. **🛠️ Indexing Pipeline (`/pipeline`)**: Interactive 6-stage telemetry showing Upload → Extract → Clean → Chunk → Embed → Store with step-by-step trace views.
4. **🧩 Chunk Explorer (`/chunks`)**: Inspect individual chunks with overlap highlighting (previous overlap in yellow, next in blue), token counts, citations, and multi-faceted filtering.
5. **🔢 Embedding Explorer (`/embeddings`)**: Single vector inspector (dimensions, L2 norm, min/max values) and 2D PCA projection map with interactive question placement.
6. **🗄️ ChromaDB Explorer (`/database`)**: Browse ChromaDB records, metadata inspector, pagination, and safe deletion controls.
7. **💬 Ask Your Documents (`/chat`)**: RAG chat assistant with citation cards, similarity thresholds, retrieval diagnostics, and example questions.
8. **🔎 Search & Retrieval (`/retrieval`)**: Diagnostic comparison between semantic vector search and keyword search.
9. **⚙️ System Settings (`/settings`)**: Configuration inspector, OpenAI connection tester, index rebuilder, and environment reload.

## Running Frontend + Backend Together

From the `frontend/` directory:
```bash
npm run dev
```

This starts both **FastAPI** (`http://127.0.0.1:8000`) and **Next.js** (`http://localhost:3000`) concurrently.

Alternatively, from the project root:
```bash
./run.sh
# or
npm run dev
```

### Starting Independently
- Frontend only: `npm run dev:frontend`
- Backend only: `npm run dev:backend` or `python run_backend.py`

