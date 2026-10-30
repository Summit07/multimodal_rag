"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Layers,
  FileText,
  AlertCircle,
  Binary,
  Database,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { Header } from "@/components/Header";
import { PipelineDiagram } from "@/components/PipelineDiagram";
import { api, PipelineTotals } from "@/lib/api";

export default function PipelinePage() {
  const [totals, setTotals] = useState<PipelineTotals | null>(null);
  const [selectedDocId, setSelectedDocId] = useState<string>("");
  const [docDetail, setDocDetail] = useState<{ document: any; trace: any; records: any[] } | null>(null);
  const [activeTab, setActiveTab] = useState<"extract" | "clean" | "chunks" | "embed" | "store">("extract");
  const [rawSectionIdx, setRawSectionIdx] = useState<number>(0);
  const [cleanSectionIdx, setCleanSectionIdx] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [traceLoading, setTraceLoading] = useState<boolean>(false);

  useEffect(() => {
    loadTotals();
  }, []);

  const loadTotals = async () => {
    try {
      setLoading(true);
      const res = await api.getPipelineTotals();
      setTotals(res);
      if (res.documents && res.documents.length > 0) {
        const firstId = res.documents[0].document_id;
        setSelectedDocId(firstId);
        loadDocTrace(firstId);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  };

  const loadDocTrace = async (docId: string) => {
    try {
      setTraceLoading(true);
      const res = await api.getPipelineTrace(docId);
      setDocDetail(res);
      setRawSectionIdx(0);
      setCleanSectionIdx(0);
    } catch {
      setDocDetail(null);
    } finally {
      setTraceLoading(false);
    }
  };

  const handleDocChange = (docId: string) => {
    setSelectedDocId(docId);
    loadDocTrace(docId);
  };

  const rawSections = docDetail?.trace?.raw_sections || [];
  const cleanSections = docDetail?.trace?.clean_sections || [];
  const chunks = docDetail?.trace?.chunks || [];
  const records = docDetail?.records || [];

  return (
    <div>
      <Header
        title="Indexing Pipeline"
        subtitle="Upload → Extract → Clean → Chunk → Embed → Store in ChromaDB, shown with real data from your files."
        icon="🛠️"
      />

      {loading ? (
        <div className="py-12 text-center text-sm text-gray-500 animate-pulse">
          Loading pipeline telemetry…
        </div>
      ) : !totals || totals.documents.length === 0 ? (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-8 text-center shadow-sm">
          <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
            No document has been processed yet.
          </p>
          <p className="text-xs text-gray-400 mt-1">
            Upload one on the Upload Documents page; its pipeline will appear here.
          </p>
          <div className="mt-4">
            <PipelineDiagram />
          </div>
          <Link
            href="/upload"
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-semibold hover:bg-indigo-700 transition-colors"
          >
            Go to Upload Documents →
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Totals across all indexed documents */}
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm">
            <h2 className="text-base font-bold text-gray-900 dark:text-white mb-2">
              All indexed documents together
            </h2>
            <PipelineDiagram stages={totals.stages} />
          </div>

          {/* Follow one document */}
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="text-base font-bold text-gray-900 dark:text-white">
                  Follow one document
                </h2>
                <p className="text-xs text-gray-500">
                  Inspect the step-by-step trace of how this document was indexed
                </p>
              </div>

              {/* Document select dropdown */}
              <select
                value={selectedDocId}
                onChange={(e) => handleDocChange(e.target.value)}
                className="px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs sm:text-sm font-medium text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
              >
                {totals.documents.map((d: any) => (
                  <option key={d.document_id} value={d.document_id}>
                    {d.filename} ({d.status})
                  </option>
                ))}
              </select>
            </div>

            {/* Document metadata chips */}
            {docDetail && (
              <div className="mb-4 p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 text-xs text-gray-600 dark:text-gray-300 font-mono flex flex-wrap gap-x-4 gap-y-1">
                <span>ID: <code className="text-indigo-600 dark:text-indigo-400 font-bold">{docDetail.document.document_id}</code></span>
                <span>SHA-256: <code>{docDetail.document.file_hash?.slice(0, 16)}…</code></span>
                <span>Chunk: {docDetail.document.chunk_size || "—"} / {docDetail.document.chunk_overlap || "—"} tok</span>
                <span>Time: {docDetail.document.processing_seconds ? `${docDetail.document.processing_seconds}s` : "—"}</span>
              </div>
            )}

            {/* Document pipeline stages */}
            {docDetail?.document?.stages && (
              <div className="mb-6">
                <PipelineDiagram stages={docDetail.document.stages} />
              </div>
            )}

            {/* Tabs */}
            {traceLoading ? (
              <div className="py-12 text-center text-xs text-gray-400">Loading trace details…</div>
            ) : !docDetail?.trace ? (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/20 text-xs text-amber-800 dark:text-amber-200">
                No pipeline trace is stored for this document (it failed before chunking, or was indexed elsewhere).
              </div>
            ) : (
              <div>
                <div className="flex border-b border-gray-200 dark:border-gray-800 mb-4 overflow-x-auto">
                  {[
                    { id: "extract", label: `1–2 · Extracted (${rawSections.length})` },
                    { id: "clean", label: `3 · Cleaned (${cleanSections.length})` },
                    { id: "chunks", label: `4 · Chunks (${chunks.length})` },
                    { id: "embed", label: `5 · Embeddings (${records.length})` },
                    { id: "store", label: `6 · ChromaDB (${records.length})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id as any)}
                      className={`px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors ${
                        activeTab === tab.id
                          ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                          : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Tab 1: Extracted text */}
                {activeTab === "extract" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <span><strong>{rawSections.length}</strong> extracted section(s). Each has source metadata.</span>
                      {rawSections.length > 1 && (
                        <div className="flex items-center gap-2">
                          <span>Section:</span>
                          <input
                            type="number"
                            min={1}
                            max={rawSections.length}
                            value={rawSectionIdx + 1}
                            onChange={(e) => setRawSectionIdx(Math.max(0, Math.min(rawSections.length - 1, Number(e.target.value) - 1)))}
                            className="w-16 px-2 py-1 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded text-center text-xs"
                          />
                          <span>of {rawSections.length}</span>
                        </div>
                      )}
                    </div>
                    {rawSections[rawSectionIdx] && (
                      <div>
                        <div className="text-xs text-indigo-600 dark:text-indigo-400 font-mono mb-1">
                          Group: {rawSections[rawSectionIdx].group_key} · Method: {rawSections[rawSectionIdx].extraction_method}
                        </div>
                        <textarea
                          readOnly
                          value={rawSections[rawSectionIdx].text}
                          rows={8}
                          className="w-full p-3 font-mono text-xs bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl outline-none"
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Tab 2: Cleaned text */}
                {activeTab === "clean" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <span>Normalized <strong>{cleanSections.length}</strong> sections. Compare before and after cleaning:</span>
                      {cleanSections.length > 1 && (
                        <div className="flex items-center gap-2">
                          <span>Section:</span>
                          <input
                            type="number"
                            min={1}
                            max={cleanSections.length}
                            value={cleanSectionIdx + 1}
                            onChange={(e) => setCleanSectionIdx(Math.max(0, Math.min(cleanSections.length - 1, Number(e.target.value) - 1)))}
                            className="w-16 px-2 py-1 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded text-center text-xs"
                          />
                          <span>of {cleanSections.length}</span>
                        </div>
                      )}
                    </div>
                    {cleanSections[cleanSectionIdx] && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <span className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Before Cleaning</span>
                          <textarea
                            readOnly
                            value={rawSections[cleanSectionIdx]?.text || "(not found)"}
                            rows={8}
                            className="w-full p-3 font-mono text-xs bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl outline-none"
                          />
                        </div>
                        <div>
                          <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 block mb-1">After Cleaning</span>
                          <textarea
                            readOnly
                            value={cleanSections[cleanSectionIdx].text}
                            rows={8}
                            className="w-full p-3 font-mono text-xs bg-gray-50 dark:bg-gray-800 border border-indigo-200 dark:border-indigo-900 rounded-xl outline-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Tab 3: Chunks */}
                {activeTab === "chunks" && (
                  <div className="space-y-4">
                    <p className="text-xs text-gray-500">
                      <strong>{chunks.length}</strong> chunk(s) generated. See <strong>Chunk Explorer</strong> for visual overlap highlighting.
                    </p>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 text-gray-500">
                          <tr>
                            <th className="p-2.5">#</th>
                            <th className="p-2.5">Chunk ID</th>
                            <th className="p-2.5">Tokens</th>
                            <th className="p-2.5">Preview</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                          {chunks.map((c: any) => (
                            <tr key={c.chunk_id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/40">
                              <td className="p-2.5 font-mono">{c.chunk_index}</td>
                              <td className="p-2.5 font-mono text-indigo-600 dark:text-indigo-400 font-semibold">{c.chunk_id}</td>
                              <td className="p-2.5 font-mono">{c.token_count}</td>
                              <td className="p-2.5 text-gray-600 dark:text-gray-300 max-w-md truncate">
                                {c.text}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Tab 4: Embeddings */}
                {activeTab === "embed" && (
                  <div className="space-y-3">
                    <p className="text-xs text-gray-500">
                      <strong>{records.length}</strong> vectors stored. First 10 values of each chunk vector:
                    </p>
                    <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                      {records.map((r: any) => (
                        <div key={r.chunk_id} className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl text-xs font-mono">
                          <span className="text-indigo-600 dark:text-indigo-400 font-bold">{r.chunk_id}: </span>
                          <span className="text-gray-600 dark:text-gray-400">
                            [{r.embedding?.map((v: number) => v.toFixed(4)).join(", ")}…]
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Tab 5: ChromaDB Records */}
                {activeTab === "store" && (
                  <div className="space-y-4">
                    <p className="text-xs text-gray-500">
                      ChromaDB holds <strong>{records.length}</strong> record(s) for this document.
                    </p>
                    <div className="space-y-3">
                      {records.slice(0, 10).map((r: any) => (
                        <div key={r.chunk_id} className="p-4 border border-gray-200 dark:border-gray-800 rounded-xl bg-gray-50/50 dark:bg-gray-800/40 space-y-2">
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-bold text-indigo-600 dark:text-indigo-400">{r.chunk_id}</span>
                            <span className="text-gray-400">{r.embedding_length} dimensions</span>
                          </div>
                          <p className="text-xs text-gray-700 dark:text-gray-300 line-clamp-3">
                            {r.text}
                          </p>
                          <pre className="p-2 bg-gray-100 dark:bg-gray-900 rounded-lg text-[11px] overflow-x-auto text-gray-600 dark:text-gray-400">
                            {JSON.stringify(r.metadata, null, 2)}
                          </pre>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

