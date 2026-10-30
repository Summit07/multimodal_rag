/**
 * Client API for communicating with the FastAPI backend.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export interface StatusData {
  status: string;
  openai_ready: boolean;
  openai_error: string | null;
  records_count: number;
  embedding_model: string;
  chat_model: string;
  chunk_size: number;
  chunk_overlap: number;
  top_k: number;
  max_upload_size_mb: number;
  collection_name: string;
  distance_metric: string;
  validation_problems: string[];
}

export interface DashboardData {
  metrics: {
    documents_indexed: number;
    documents_total: number;
    chunks_total: number;
    embeddings_total: number;
    chroma_records: number;
    last_indexed_at: string | null;
    embedding_model: string;
    collection_name: string;
  };
  openai_ready: boolean;
  openai_error: string | null;
  documents: Array<{
    document_id: string;
    filename: string;
    document_type: string;
    status: string;
    chunk_count: number;
    units: Record<string, number>;
    embedding_model: string;
    indexed_at: string | null;
    file_hash: string;
  }>;
}

export interface StageResult {
  key: string;
  name: string;
  description?: string;
  status: "pending" | "done" | "skipped" | "failed" | "running";
  input?: string;
  output?: string;
  count?: number;
  seconds?: number;
  message?: string;
}

export interface IndexReport {
  filename: string;
  status: "indexed" | "duplicate" | "failed";
  document_id: string | null;
  message: string;
  warnings: string[];
  units: Record<string, number>;
  sections: number;
  chunks: number;
  embeddings: number;
  dimension: number | null;
  stored_records: number;
  seconds: number;
  stages: StageResult[];
}

export interface PipelineTotals {
  indexed_count: number;
  stages: StageResult[];
  documents: any[];
}

export interface ChunkItem {
  chunk_id: string;
  document_id: string;
  source_file: string;
  document_type: string;
  chunk_index: number;
  page_number?: number | null;
  sheet_name?: string | null;
  section_title?: string | null;
  token_count: number;
  text: string;
  citation: string;
  overlap_prefix?: string;
  overlap_suffix?: string;
  has_prev: boolean;
  has_next: boolean;
}

export interface ChunksResponse {
  total_all: number;
  total_filtered: number;
  chunks: ChunkItem[];
  available_files: string[];
  available_types: string[];
  available_pages: number[];
  available_sheets: string[];
}

export interface PcaPoint {
  x: number;
  y: number;
  source: string;
  chunk_id: string;
  chunk_index: number;
  preview: string;
  citation: string;
}

export interface PcaResponse {
  error?: string;
  points: PcaPoint[];
  question_point?: {
    x?: number;
    y?: number;
    text?: string;
    error?: string;
  } | null;
}

export interface VectorDetail {
  chunk_id: string;
  text: string;
  metadata: Record<string, any>;
  dimension: number;
  l2_norm: number;
  min_value: number;
  max_value: number;
  first_10: number[];
  full_vector: number[];
  total_chunks_in_file: number;
}

export interface DatabaseRecordsResponse {
  total_records: number;
  collection_total: number;
  page: number;
  page_size: number;
  collection_name: string;
  distance_metric: string;
  stored_embedding_model: string | null;
  stored_dimension: number | null;
  persist_directory: string;
  sources: Array<{ name: string; document_id: string }>;
  records: Array<{
    chunk_id: string;
    text: string;
    metadata: Record<string, any>;
    embedding_preview: number[];
    dimension: number;
  }>;
}

export interface ChatCitation {
  label: string;
  chunk_id: string;
  text: string;
  metadata: Record<string, any>;
  citation: string;
  similarity?: number | null;
  distance?: number;
}

export interface ChatRetrievedChunk {
  rank: number;
  chunk_id: string;
  text: string;
  metadata: Record<string, any>;
  citation: string;
  similarity?: number | null;
  distance: number;
  keyword_overlap: number;
  below_threshold: boolean;
}

export interface ChatResponse {
  question: string;
  answer: string;
  grounded: boolean;
  citations: ChatCitation[];
  diagnostics: string[];
  retrieved_chunks: ChatRetrievedChunk[];
}

export interface RetrievalDiagnoseResponse {
  query: {
    question: string;
    embedding_model: string;
    query_dimension: number;
    top_k: number;
    metric: string;
    passed_threshold: number;
    filtered_out: number;
  };
  diagnostics: string[];
  retrieved_chunks: Array<{
    rank: number;
    chunk_id: string;
    text: string;
    metadata: Record<string, any>;
    citation: string;
    distance: number;
    similarity?: number | null;
    keyword_overlap: number;
    sent_to_llm: boolean;
  }>;
  keyword_hits: Array<{
    keyword_matches: number;
    chunk_id: string;
    text: string;
    metadata: Record<string, any>;
    citation: string;
    in_semantic_search: boolean;
  }>;
}

export interface SettingsData {
  summary: Record<string, any>;
  problems: string[];
  has_api_key: boolean;
  embedding_model: string;
  chat_model: string;
  stored_embedding_model: string | null;
  model_mismatch: boolean;
  chunk_size: number;
  chunk_overlap: number;
  top_k: number;
}

// -----------------------------------------------------------------------------
// Fetch Helpers
// -----------------------------------------------------------------------------

async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      ...(options?.headers || {}),
    },
  });

  if (!res.ok) {
    let errorMsg = `HTTP Error ${res.status}`;
    try {
      const errJson = await res.json();
      errorMsg = errJson.detail || errJson.message || errorMsg;
    } catch {
      errorMsg = await res.text() || errorMsg;
    }
    throw new Error(errorMsg);
  }

  return res.json();
}

export const api = {
  getStatus: () => request<StatusData>("/api/status"),
  getDashboard: () => request<DashboardData>("/api/dashboard"),
  
  uploadFiles: (formData: FormData) =>
    request<{ reports: IndexReport[] }>("/api/upload", {
      method: "POST",
      body: formData,
    }),

  getPipelineTotals: () => request<PipelineTotals>("/api/pipeline/totals"),
  getPipelineTrace: (documentId: string) =>
    request<{ document: any; trace: any; records: any[] }>(`/api/pipeline/trace/${documentId}`),

  getChunks: (params?: {
    files?: string[];
    types?: string[];
    search?: string;
    page?: number;
    sheet?: string;
  }) => {
    const q = new URLSearchParams();
    if (params?.files) params.files.forEach((f) => q.append("files", f));
    if (params?.types) params.types.forEach((t) => q.append("types", t));
    if (params?.search) q.append("search", params.search);
    if (params?.page !== undefined && params?.page !== null) q.append("page", String(params.page));
    if (params?.sheet) q.append("sheet", params.sheet);
    return request<ChunksResponse>(`/api/chunks?${q.toString()}`);
  },

  getEmbeddingsSummary: () =>
    request<{
      stored_vectors: number;
      dimension: number | null;
      embedding_model: string;
      files: string[];
      openai_ready: boolean;
    }>("/api/embeddings/summary"),

  getEmbeddingsPca: (question?: string) => {
    const q = question ? `?question=${encodeURIComponent(question)}` : "";
    return request<PcaResponse>(`/api/embeddings/pca${q}`);
  },

  getSingleVector: (sourceFile: string, chunkIndex: number) => {
    const q = new URLSearchParams({
      source_file: sourceFile,
      chunk_index: String(chunkIndex),
    });
    return request<VectorDetail>(`/api/embeddings/vector?${q.toString()}`);
  },

  getDatabaseRecords: (documentId?: string, page: number = 1, pageSize: number = 25) => {
    const q = new URLSearchParams({
      page: String(page),
      page_size: String(pageSize),
    });
    if (documentId) q.append("document_id", documentId);
    return request<DatabaseRecordsResponse>(`/api/database/records?${q.toString()}`);
  },

  deleteDocument: (documentId: string) =>
    request<{ deleted: boolean; removed_records: number }>(
      `/api/database/document/${documentId}`,
      { method: "DELETE" }
    ),

  deleteAllDatabase: () =>
    request<{ deleted: boolean; message: string }>("/api/database/all", {
      method: "DELETE",
    }),

  askChat: (data: { question: string; top_k?: number; min_similarity?: number | null }) =>
    request<ChatResponse>("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),

  diagnoseRetrieval: (data: { question: string; top_k?: number; min_similarity?: number | null }) =>
    request<RetrievalDiagnoseResponse>("/api/retrieval/diagnose", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),

  getSettings: () => request<SettingsData>("/api/settings"),

  testConnection: () =>
    request<{
      results: Record<string, { model: string; ok: boolean; message: string }>;
    }>("/api/settings/test-connection", {
      method: "POST",
    }),

  rebuildIndex: (chunkSize: number, chunkOverlap: number) =>
    request<{ success: boolean; reports: IndexReport[]; message: string }>(
      "/api/settings/rebuild",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chunk_size: chunkSize, chunk_overlap: chunkOverlap }),
      }
    ),

  reloadSettings: () =>
    request<{ reloaded: boolean; message: string }>("/api/settings/reload", {
      method: "POST",
    }),
};

