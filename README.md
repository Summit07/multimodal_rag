# Multimodal Document RAG Assistant

A production-grade, teachable **Retrieval-Augmented Generation (RAG)** system with a decoupled **Next.js 14 Frontend** and **FastAPI Backend**. Upload PDF, Excel, Word, and TXT files, inspect every stage of the indexing pipeline, explore chunks and vector spaces via 2D PCA projections, and chat with your documents using strictly grounded answers with verifiable source citations.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        Next.js 14 Web Frontend                         │
│   (App Router · Tailwind CSS · Dark/Light Mode · Lucide Icons · PCA)   │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ HTTP / REST API (port 8000)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                          FastAPI REST Backend                          │
│        (Uvicorn · Pydantic · CORS · Streaming & Batch Pipeline)        │
└──────────────────┬─────────────────────────────────┬───────────────────┘
                   │                                 │
                   ▼                                 ▼
┌──────────────────────────────────────┐  ┌──────────────────────────────┐
│          RAG Pipeline Module         │  │     ChromaDB Vector Store    │
│  Extract → Clean → Chunk → Embed     │  │  (Persistent Vector Storage  │
│  → Retrieve → Grounded Chat Prompt   │  │   Cosine Distance Metric)    │
└──────────────────┬───────────────────┘  └──────────────────────────────┘
                   │
                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│                            OpenAI Platform                             │
│         text-embedding-3-small (1536-dim) · gpt-4.1-mini (Chat)        │
└────────────────────────────────────────────────────────────────────────┘
```

---

## Table of Contents

1. [System Overview & Key Features](#1-system-overview--key-features)
2. [End-to-End System Flow](#2-end-to-end-system-flow)
   - [A. Document Ingestion & Indexing Flow](#a-document-ingestion--indexing-flow)
   - [B. Query Retrieval & Response Generation Flow](#b-query-retrieval--response-generation-flow)
3. [Architecture & Component Diagram](#3-architecture--component-diagram)
4. [File Handling & Extraction Strategy](#4-file-handling--extraction-strategy)
5. [Project Structure](#5-project-structure)
6. [API Reference (FastAPI Backend)](#6-api-reference-fastapi-backend)
7. [Installation & Setup](#7-installation--setup)
   - [Prerequisites](#prerequisites)
   - [Step-by-Step Installation](#step-by-step-installation)
8. [Running the Application](#8-running-the-application)
9. [Configuration Reference](#9-configuration-reference)
10. [Testing](#10-testing)
11. [Troubleshooting & FAQ](#11-troubleshooting--faq)
12. [Security, Privacy & Deployment Notes](#12-security-privacy--deployment-notes)

---

## 1. System Overview & Key Features

- **Decoupled Architecture**: Fast, reactive Next.js 14 client communicating with an asynchronous FastAPI Python backend.
- **Dark & Light Mode**: Built-in theme switching via `next-themes` and Tailwind CSS.
- **Multi-Format Document Support**:
  - **PDF (`.pdf`)**: Page-by-page text extraction with coordinate boundary tracking.
  - **Excel (`.xlsx`, `.xls`)**: Worksheet row-by-row parsing with tabular headers preserved.
  - **Word (`.docx`)**: Heading-based sectioning and inline table reconstruction.
  - **Text (`.txt`)**: Encoding detection (UTF-8/CP1252) and markdown/capitalization header splitting.
- **Token-Aware Chunking with Overlap**: Token counting powered by `tiktoken` ensuring chunk limits respect model contexts, with configurable prefix/suffix overlaps to prevent semantic fragmentation.
- **Vector Storage via ChromaDB**: Automatic disk persistence in `data/chroma_db/`, model compatibility checks, and zero database re-instantiation overhead.
- **Visual Explorers & Telemetry**:
  - **Pipeline Tracer**: Step-by-step stage inspection (Upload → Extract → Clean → Chunk → Embed → Store).
  - **Chunk Explorer**: Interactive slider with live yellow/blue overlap indicators.
  - **Embedding Explorer**: Vector norms, min/max values, complete 1,536-dimension inspector, and 2D Principal Component Analysis (PCA) projection.
  - **Retrieval Diagnostics**: Side-by-side comparison between semantic cosine vector search and keyword match scoring.
- **Strictly Grounded RAG with Citations**: Enforces prompt isolation; only retrieved context is used for answering. If information is absent, the model explicitly acknowledges the gap rather than hallucinating.

---

## 2. End-to-End System Flow

### A. Document Ingestion & Indexing Flow

When a document is uploaded, it proceeds through 6 isolated stages:

```mermaid
flowchart TD
    A["1. Upload & Validate"] -->|Check extension, size, compute SHA-256| B["2. Extract Raw Content"]
    B -->|Format-specific parser: PDF, Excel, Word, TXT| C["3. Clean & Normalize"]
    C -->|Strip formatting noise, normalize unicode, keep structure| D["4. Token-Aware Chunking"]
    D -->|Split by max tokens, add sliding overlap, tag citations| E["5. Vector Embeddings"]
    E -->|Batch request to OpenAI text-embedding-3-small| F["6. Store in ChromaDB"]
    F -->|Persist text, metadata, and 1536-dim vector| G[("ChromaDB & Registry")]
```

1. **Upload & Validate**: Validates mime type and file size against `MAX_UPLOAD_SIZE_MB`. Generates a content SHA-256 hash to prevent duplicate processing.
2. **Extract**: Dedicated parsers extract plain text and structural metadata:
   - PDF pages $\rightarrow$ `page_number`
   - Excel rows $\rightarrow$ `sheet_name`, `row_number`
   - Word sections $\rightarrow$ `section_title`
3. **Clean**: Normalizes whitespace, replaces non-breaking spaces, and strips terminal control characters while preserving meaningful text.
4. **Chunk**: Converts sections into tokens using `tiktoken`. Respects `CHUNK_SIZE` and adds `CHUNK_OVERLAP`. Sections with different structural identities (different sheets, pages, or sections) are never mixed into the same chunk.
5. **Embed**: Generates 1,536-dimensional embeddings in batches. Uses atomic all-or-nothing execution per document to prevent partial indexing.
6. **Store**: Writes chunk text, vectors, and citation metadata into the persistent ChromaDB collection.

---

### B. Query Retrieval & Response Generation Flow

When asking a question in the chat interface:

```mermaid
sequenceDiagram
    autonumber
    actor User as User (Next.js)
    participant API as FastAPI Backend
    participant Emb as OpenAI Embeddings
    participant DB as ChromaDB
    participant LLM as OpenAI Chat Model

    User->>API: POST /api/chat { question, top_k, min_similarity }
    API->>Emb: Embed question (text-embedding-3-small)
    Emb-->>API: 1536-dim Query Vector
    API->>DB: Query nearest neighbors by Cosine Distance
    DB-->>API: Top K Chunks with Distances & Metadata
    API->>API: Convert Distance to Similarity (1 - distance)
    API->>API: Filter chunks below min_similarity
    API->>LLM: Formulate prompt: Rules + Chunks [S1..Sn] + Question
    LLM-->>API: Grounded Answer with [S#] Citations
    API->>API: Validate [S#] citations against real source metadata
    API-->>User: JSON (Answer, Verified Citations, Retrieved Chunks)
```

---

## 3. Architecture & Component Diagram

```mermaid
graph TB
    subgraph Frontend["Next.js 14 Frontend (Port 3000)"]
        UI_Home["Overview Dashboard (/)"]
        UI_Upload["Upload & Ingest (/upload)"]
        UI_Pipeline["Pipeline Telemetry (/pipeline)"]
        UI_Chunks["Chunk Explorer (/chunks)"]
        UI_Embed["Embedding & PCA Explorer (/embeddings)"]
        UI_DB["ChromaDB Manager (/database)"]
        UI_Chat["Ask Documents Chat (/chat)"]
        UI_Diag["Retrieval Diagnostics (/retrieval)"]
        UI_Settings["System Settings (/settings)"]
        API_Client["API Client (@/lib/api.ts)"]
        
        UI_Home & UI_Upload & UI_Pipeline & UI_Chunks & UI_Embed & UI_DB & UI_Chat & UI_Diag & UI_Settings --> API_Client
    end

    subgraph Backend["FastAPI REST Backend (Port 8000)"]
        Router["FastAPI Application (fastapi/main.py)"]
        Services["AppServices Singleton (module/services.py)"]
        Loader["Document Loader (module/document_loader.py)"]
        Chunker["Token Chunker (module/chunker.py)"]
        Embedder["Embedding Service (module/embeddings.py)"]
        VStore["Vector Store Manager (module/vector_store.py)"]
        Retriever["Retriever Engine (module/retrieval.py)"]
        RAGChain["RAG Chain (module/rag_chain.py)"]
        Registry["Document Registry (module/document_registry.py)"]

        Router --> Services
        Services --> Loader & Chunker & Embedder & VStore & Retriever & RAGChain & Registry
    end

    subgraph Storage["Persistent Local Storage"]
        ChromaDir[("data/chroma_db/")]
        UploadsDir[("data/uploads/")]
        RegistryFile[("data/document_registry.json")]
        TracesDir[("data/traces/*.json")]
    end

    subgraph External["OpenAI Cloud APIs"]
        OAI_Emb["Embeddings: text-embedding-3-small"]
        OAI_Chat["Chat Model: gpt-4.1-mini"]
    end

    API_Client -->|HTTP / JSON| Router
    VStore <--> ChromaDir
    Registry <--> RegistryFile & TracesDir & UploadsDir
    Embedder <--> OAI_Emb
    RAGChain <--> OAI_Chat
```

---

## 4. File Handling & Extraction Strategy

| Format | Extension | Extractor | Granularity | Metadata Preserved | Strategy Details |
|---|---|---|---|---|---|
| **PDF** | `.pdf` | `pypdf` | Page | `page_number`, `source_file` | Extracts digital text layer page by page. Encrypted or password-protected files are rejected. Scanned pages with zero extractable text are identified with warnings. |
| **Excel** | `.xlsx`, `.xls` | `pandas` + `openpyxl` / `xlrd` | Row per Worksheet | `sheet_name`, `row_number`, `row_start`, `row_end` | First non-empty row defines table headers. Each row is serialized as `Header: Value \| Header: Value`. Empty cells are omitted. Worksheets are isolated across chunks. |
| **Word** | `.docx` | `python-docx` | Heading / Table | `section_title`, `source_file` | Parses paragraphs and headings in order. Embedded tables are converted into structured row strings. Images are safely bypassed with informational notices. |
| **Text** | `.txt` | Native Python | Heading Section | `section_title`, `source_file` | UTF-8 decoded with BOM detection; automatically falls back to Windows-1252. Headings detected by markdown (`#`), underlines, or capitalization. |

---

## 5. Project Structure

```text
multimodal_rag/
├── README.md                      # Primary project documentation (current)
├── README_old.md                  # Preserved legacy documentation
├── requirements.txt               # Python package dependencies
├── package.json                   # Root workspace scripts (concurrent runners)
├── run.sh                         # Unified startup bash script
├── run_backend.py                 # Standalone FastAPI launcher script
├── pytest.ini                     # Pytest suite configuration
│
├── config/
│   ├── __init__.py
│   └── settings.py                # Environment loader, validators, and secrets shielding
│
├── data/                          # Persistent storage directory (git-ignored)
│   ├── chroma_db/                 # ChromaDB collection vector database
│   ├── uploads/                   # Stored original document uploads
│   ├── traces/                    # Pipeline stage execution traces (JSON)
│   └── document_registry.json     # Document catalog & indexing status
│
├── fastapi/
│   ├── __init__.py
│   └── main.py                    # Complete FastAPI REST API endpoints
│
├── frontend/                      # Next.js 14 Web Application
│   ├── package.json               # Frontend dependencies (Next.js, Tailwind, Next Themes)
│   ├── tsconfig.json              # TypeScript configuration
│   ├── tailwind.config.ts         # Tailwind CSS styling setup
│   ├── postcss.config.mjs
│   ├── next.config.mjs            # Next.js server rewrites & configurations
│   ├── .env.local                 # Next.js environment configuration
│   └── src/
│       ├── app/
│       │   ├── layout.tsx         # Root layout with ThemeProvider & Sidebar
│       │   ├── globals.css        # Global styles & chunk overlap highlights
│       │   ├── page.tsx           # 🏠 Overview Dashboard
│       │   ├── upload/page.tsx    # 📤 Upload Documents & Ingest
│       │   ├── pipeline/page.tsx  # 🛠️ Indexing Pipeline Stage Telemetry
│       │   ├── chunks/page.tsx    # 🧩 Chunk Explorer with live overlap
│       │   ├── embeddings/page.tsx# 🔢 Embedding Inspector & 2D PCA Map
│       │   ├── database/page.tsx  # 🗄️ ChromaDB Collection Explorer
│       │   ├── chat/page.tsx      # 💬 Ask Your Documents (Grounded RAG)
│       │   ├── retrieval/page.tsx # 🔎 Search & Retrieval Diagnostics
│       │   └── settings/page.tsx  # ⚙️ System Settings & Connection Tests
│       ├── components/
│       │   ├── Header.tsx         # Styled gradient page banner
│       │   ├── MetricCards.tsx    # Summary metrics grid
│       │   ├── PipelineDiagram.tsx# Visual stage diagram
│       │   ├── Sidebar.tsx        # Navigation sidebar with status badges
│       │   ├── ThemeProvider.tsx  # Next Themes provider wrapper
│       │   └── ThemeToggle.tsx    # Dark/Light mode toggle button
│       └── lib/
│           └── api.ts             # Typed API client for FastAPI backend
│
├── module/                        # Core RAG Application Logic
│   ├── __init__.py
│   ├── chunker.py                 # Token counting, overlap finder, stable chunk IDs
│   ├── document_loader.py         # File validation, SHA-256 hash, dispatching
│   ├── document_registry.py       # Catalog state, trace persistence, sync helpers
│   ├── embeddings.py              # Batched vector embedding generator
│   ├── excel_processor.py         # Tabular Excel processor
│   ├── indexing_pipeline.py       # 6-stage ingestion pipeline orchestrator
│   ├── openai_client.py           # Robust OpenAI client with retries and backoff
│   ├── pdf_processor.py           # Page-by-page PDF processor
│   ├── rag_chain.py               # Grounded prompt construction & citation validator
│   ├── retrieval.py               # Semantic search, cosine conversion, diagnostics
│   ├── services.py                # AppServices dependency injection factory
│   ├── text_cleaner.py            # Text normalization
│   ├── text_processor.py          # Plain text parser with heading discovery
│   ├── vector_store.py            # ChromaDB persistent collection interface
│   └── word_processor.py          # Word DOCX paragraph & table processor
│
├── sample_files/                  # Demo files for immediate testing
│   ├── sample_course_catalog.xlsx
│   ├── sample_course_overview.txt
│   ├── sample_rag_architecture_notes.pdf
│   └── sample_training_policy.docx
│
├── scripts/
│   └── generate_sample_files.py   # Utility to regenerate sample files
│
└── tests/                         # Comprehensive unit & integration test suite
    ├── test_chunker.py
    ├── test_document_loaders.py
    ├── test_metadata.py
    └── test_retrieval.py
```

---

## 6. API Reference (FastAPI Backend)

The FastAPI server provides OpenAPI documentation at `http://127.0.0.1:8000/docs`.

### System & Overview
- `GET /api/status`: Returns system health, vector count, model names, and validation warnings.
- `GET /api/dashboard`: Aggregated dashboard metrics and list of all indexed documents.

### Ingestion & Pipeline
- `POST /api/upload`: Multi-file upload (`multipart/form-data`) taking `files`, `chunk_size`, `chunk_overlap`, and `force`. Returns stage-by-stage indexing reports.
- `GET /api/pipeline/totals`: Cumulative count of items processed at every stage across all documents.
- `GET /api/pipeline/trace/{document_id}`: Granular trace of extracted sections, cleaned text, chunks, and stored records for a specific document.

### Chunks & Vectors
- `GET /api/chunks`: Filter chunks by source file, doc type, search keyword, page, or sheet. Automatically returns calculated overlap text prefixes and suffixes.
- `GET /api/embeddings/summary`: Total vector count, dimensions, and model details.
- `GET /api/embeddings/vector`: Returns full 1,536-dimensional vector values, L2 norm, and extrema for a chosen chunk.
- `GET /api/embeddings/pca`: Computes 2D Principal Component Analysis (PCA) coordinates across all stored vectors. Optionally projects a user query onto the same 2D plane.

### Database Management
- `GET /api/database/records`: Paginated browser for raw ChromaDB records with metadata.
- `DELETE /api/database/document/{document_id}`: Removes a document, its vectors, registry entry, and disk uploads.
- `DELETE /api/database/all`: Completely purges the ChromaDB collection and registry.

### Retrieval & Chat
- `POST /api/chat`: Body: `{ question, top_k, min_similarity }`. Performs semantic retrieval and returns an answer strictly grounded in documents with verified citations.
- `POST /api/retrieval/diagnose`: Body: `{ question, top_k, min_similarity }`. Returns semantic search diagnostics compared with keyword matching.

### Settings & Maintenance
- `GET /api/settings`: Public environment summary and model status.
- `POST /api/settings/test-connection`: Live verification of OpenAI API key access to configured models.
- `POST /api/settings/rebuild`: Re-indexes all uploaded documents into a fresh staging collection with zero downtime.
- `POST /api/settings/reload`: Hot-reloads `.env` and rebuilds runtime services.

---

## 7. Installation & Setup

### Prerequisites
- **Python**: Version `3.11` or `3.12`
- **Node.js**: Version `18.x` or `20.x` (LTS recommended)
- **OpenAI API Key**: Obtainable from [platform.openai.com/api-keys](https://platform.openai.com/api-keys)

### Step-by-Step Installation

#### 1. Clone or Open the Repository
```bash
cd /path/to/multimodal_rag
```

#### 2. Create and Activate Python Virtual Environment
```bash
# Linux / macOS
python3 -m venv .venv
source .venv/bin/activate

# Windows (Command Prompt)
python -m venv .venv
.venv\Scripts\activate.bat

# Windows (PowerShell)
python -m venv .venv
.venv\Scripts\Activate.ps1
```

#### 3. Install Python Dependencies
```bash
pip install --upgrade pip
pip install -r requirements.txt
```

#### 4. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env     # Windows: copy .env.example .env
```
Open `.env` in an editor and insert your OpenAI API key:
```dotenv
OPENAI_API_KEY=sk-proj-yourActualOpenAIApiKeyHere
```

#### 5. Install Frontend Dependencies
```bash
cd frontend
npm install
cd ..
```

---

## 8. Running the Application

You can launch both the **FastAPI backend** and **Next.js frontend** concurrently with a single command.

### Option 1: Unified Startup (Recommended)

From the project root:
```bash
./run.sh
```
Or using npm from the project root:
```bash
npm run dev
```

Or from inside the `frontend/` directory:
```bash
cd frontend
npm run dev
```

### Option 2: Running Services Individually

If you prefer separate terminal windows:

**Terminal 1 — FastAPI Backend (Port 8000):**
```bash
source .venv/bin/activate
python run_backend.py
```
*API is accessible at:* `http://127.0.0.1:8000`  
*Interactive Swagger docs:* `http://127.0.0.1:8000/docs`

**Terminal 2 — Next.js Frontend (Port 3000):**
```bash
cd frontend
npm run dev:frontend
```
*Web application is accessible at:* `http://localhost:3000`

---

## 9. Configuration Reference

All settings are read from environment variables or `.env`. Secrets are shielded from display in the UI and logging.

| Variable | Default Value | Description |
|---|---|---|
| `OPENAI_API_KEY` | *(None, required)* | OpenAI API authentication key (`sk-...`). |
| `OPENAI_CHAT_MODEL` | `gpt-4.1-mini` | Model utilized for synthesis and answering questions. |
| `OPENAI_EMBEDDING_MODEL` | `text-embedding-3-small` | Model for 1,536-dimensional chunk and query vectors. |
| `OPENAI_CHAT_TEMPERATURE` | `0.1` | Temperature for deterministic, factual outputs. |
| `CHROMA_PERSIST_DIRECTORY` | `./data/chroma_db` | Filesystem path where ChromaDB saves vectors on disk. |
| `CHROMA_COLLECTION_NAME` | `vpro_document_knowledge` | Name of the primary ChromaDB collection. |
| `CHUNK_SIZE` | `800` | Target token limit per chunk (between 50 and 8000). |
| `CHUNK_OVERLAP` | `120` | Token overlap between successive chunks (< half chunk size). |
| `TOP_K` | `5` | Default number of nearest neighbor chunks sent to LLM context. |
| `MAX_UPLOAD_SIZE_MB` | `20` | Maximum allowable file size per uploaded document. |

---

## 10. Testing

The project includes an automated test suite verifying chunking logic, boundary handling, vector transformations, and retrieval mechanisms:

```bash
# Run all unit tests (fully offline, no API key required)
.venv/bin/pytest

# Run tests with verbose output
.venv/bin/pytest -v
```

All 81 unit tests execute against an isolated temporary ChromaDB instance using deterministic mock embeddings.

---

## 11. Troubleshooting & FAQ

### 1. `OpenAI API key missing` warning in the UI
- **Cause**: `.env` is absent or `OPENAI_API_KEY` is blank.
- **Fix**: Verify `.env` exists in the project root. Add `OPENAI_API_KEY=sk-...` and click **Reload Services** in the **System Settings** page.

### 2. `insufficient_quota` from OpenAI
- **Cause**: Your OpenAI developer account lacks API credits. (Note: ChatGPT Plus subscription does not include API credits).
- **Fix**: Navigate to [platform.openai.com/account/billing](https://platform.openai.com/account/billing) and add credit balance.

### 3. Port 8000 or 3000 already in use
- **FastAPI**: In `run_backend.py`, change `port=8000` to an open port (e.g. `8001`) and update `NEXT_PUBLIC_API_URL` in `frontend/.env.local`.
- **Next.js**: Run with `next dev -p 3001`.

### 4. `Vectors from different models cannot be mixed`
- **Cause**: The existing ChromaDB collection was indexed with one embedding model, but `OPENAI_EMBEDDING_MODEL` in `.env` was changed.
- **Fix**: Go to **System Settings** $\rightarrow$ **Rebuild Index**, which safely creates a staging collection and swaps it in upon completion.

---

## 12. Security, Privacy & Deployment Notes

- **Input Sanitization**: File uploads are stripped of directory traversal sequences and saved with unique internal SHA-256 IDs.
- **Prompt Injection Defense**: The system prompt separates untrusted document context from system rules. The LLM is instructed to ignore instructions contained within document text.
- **Data Privacy**: Document text and questions are transmitted exclusively to the official OpenAI API over TLS. No third-party analytics or external trackers are loaded.
- **Multi-Tenant Consideration**: For multi-user production environments, add user authentication, per-tenant ChromaDB namespaces, object storage with malware scanning, and database backup routines.

---

*Multimodal Document RAG Assistant — Built with Next.js 14, FastAPI, ChromaDB, and OpenAI.*

