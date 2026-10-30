"use client";

import React, { useState, useEffect } from "react";
import {
  UploadCloud,
  File,
  CheckCircle2,
  AlertCircle,
  Clock,
  Layers,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  RefreshCw,
  X,
} from "lucide-react";
import { Header } from "@/components/Header";
import { PipelineDiagram } from "@/components/PipelineDiagram";
import { api, IndexReport, StatusData } from "@/lib/api";

export default function UploadPage() {
  const [files, setFiles] = useState<File[]>([]);
  const [chunkSize, setChunkSize] = useState<number>(800);
  const [chunkOverlap, setChunkOverlap] = useState<number>(100);
  const [force, setForce] = useState<boolean>(false);
  const [status, setStatus] = useState<StatusData | null>(null);

  const [indexing, setIndexing] = useState<boolean>(false);
  const [reports, setReports] = useState<IndexReport[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [expandedFiles, setExpandedFiles] = useState<Record<string, boolean>>({});

  useEffect(() => {
    api.getStatus()
      .then((s) => {
        setStatus(s);
        if (s.chunk_size) setChunkSize(s.chunk_size);
        if (s.chunk_overlap) setChunkOverlap(s.chunk_overlap);
      })
      .catch(() => {});
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selected = Array.from(e.target.files);
      setFiles((prev) => [...prev, ...selected]);
    }
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const toggleExpand = (filename: string) => {
    setExpandedFiles((prev) => ({ ...prev, [filename]: !prev[filename] }));
  };

  const handleUploadAndIndex = async () => {
    if (files.length === 0) return;
    setError(null);
    setIndexing(true);

    try {
      const formData = new FormData();
      files.forEach((file) => formData.append("files", file));
      formData.append("chunk_size", String(chunkSize));
      formData.append("chunk_overlap", String(chunkOverlap));
      formData.append("force", String(force));

      const res = await api.uploadFiles(formData);
      setReports(res.reports);
      setFiles([]); // clear uploaded queue
    } catch (err: any) {
      setError(err.message || "Indexing failed");
    } finally {
      setIndexing(false);
    }
  };

  const indexedCount = reports.filter((r) => r.status === "indexed").length;
  const duplicateCount = reports.filter((r) => r.status === "duplicate").length;
  const failedCount = reports.filter((r) => r.status === "failed").length;
  const totalChunks = reports
    .filter((r) => r.status === "indexed")
    .reduce((sum, r) => sum + (r.embeddings || 0), 0);
  const totalSeconds = reports.reduce((sum, r) => sum + (r.seconds || 0), 0);

  return (
    <div>
      <Header
        title="Upload Documents"
        subtitle="Add PDF, Excel, Word or TXT files to the knowledge base."
        icon="📤"
      />

      {/* Info card */}
      <div className="mb-6 p-4 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900 text-xs sm:text-sm text-indigo-900 dark:text-indigo-200">
        <p>
          <strong>Supported formats:</strong> <code className="bg-indigo-100 dark:bg-indigo-900 px-1 py-0.5 rounded">.pdf</code> (text layer, page by page) ·{" "}
          <code className="bg-indigo-100 dark:bg-indigo-900 px-1 py-0.5 rounded">.xlsx</code> / <code className="bg-indigo-100 dark:bg-indigo-900 px-1 py-0.5 rounded">.xls</code> (worksheet row by row) ·{" "}
          <code className="bg-indigo-100 dark:bg-indigo-900 px-1 py-0.5 rounded">.docx</code> (paragraphs & tables) ·{" "}
          <code className="bg-indigo-100 dark:bg-indigo-900 px-1 py-0.5 rounded">.txt</code> (UTF-8, split at headings).
        </p>
        <p className="mt-1 text-xs opacity-90">
          Max size: <strong>{status?.max_upload_size_mb || 20} MB</strong> per file. Scanned PDFs/images are not supported (no OCR).
        </p>
      </div>

      {/* File dropzone & Chunk settings */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm">
          <label className="block text-sm font-semibold text-gray-900 dark:text-white mb-2">
            Select or drag and drop files
          </label>
          <div className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-xl p-8 text-center hover:border-indigo-500 dark:hover:border-indigo-400 transition-colors relative cursor-pointer group">
            <input
              type="file"
              multiple
              accept=".pdf,.xlsx,.xls,.docx,.txt"
              onChange={handleFileChange}
              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
            />
            <UploadCloud className="w-10 h-10 mx-auto text-gray-400 group-hover:text-indigo-500 transition-colors mb-2" />
            <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
              Drop files here or click to browse
            </p>
            <p className="text-xs text-gray-400 mt-1">PDF, Excel, Word, or TXT documents</p>
          </div>

          {/* Files queue */}
          {files.length > 0 && (
            <div className="mt-4 space-y-2">
              <div className="text-xs font-semibold uppercase text-gray-500">
                Selected Files ({files.length})
              </div>
              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                {files.map((f, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <File className="w-4 h-4 text-indigo-500 shrink-0" />
                      <span className="font-medium text-gray-800 dark:text-gray-200 truncate">
                        {f.name}
                      </span>
                      <span className="text-gray-400">
                        ({(f.size / 1024).toFixed(1)} KB)
                      </span>
                    </div>
                    <button
                      onClick={() => removeFile(i)}
                      className="text-gray-400 hover:text-rose-500 p-1"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Chunking configuration panel */}
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-4">
              Chunking Configuration
            </h3>

            <div className="space-y-4 text-xs">
              <div>
                <div className="flex justify-between font-medium text-gray-700 dark:text-gray-300 mb-1">
                  <span>Chunk Size (tokens)</span>
                  <span className="font-mono text-indigo-600 dark:text-indigo-400 font-semibold">{chunkSize}</span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="8000"
                  step="50"
                  value={chunkSize}
                  onChange={(e) => setChunkSize(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Max tokens per chunk. ~800 tokens ≈ 600 words.
                </p>
              </div>

              <div>
                <div className="flex justify-between font-medium text-gray-700 dark:text-gray-300 mb-1">
                  <span>Chunk Overlap (tokens)</span>
                  <span className="font-mono text-indigo-600 dark:text-indigo-400 font-semibold">{chunkOverlap}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max={Math.max(0, Math.floor(chunkSize / 2) - 1)}
                  step="10"
                  value={chunkOverlap}
                  onChange={(e) => setChunkOverlap(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Tokens repeated between chunks to avoid cutting ideas.
                </p>
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={force}
                    onChange={(e) => setForce(e.target.checked)}
                    className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-gray-700 dark:text-gray-300">
                    Re-index duplicates (force overwrite)
                  </span>
                </label>
              </div>
            </div>
          </div>

          <div className="pt-6">
            <button
              onClick={handleUploadAndIndex}
              disabled={files.length === 0 || indexing || !status?.openai_ready}
              className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-sm font-semibold transition-all shadow-md shadow-indigo-200 dark:shadow-none flex items-center justify-center gap-2"
            >
              {indexing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Processing Pipeline…</span>
                </>
              ) : (
                <>
                  <span>🚀 Index Documents</span>
                </>
              )}
            </button>
            {!status?.openai_ready && (
              <p className="text-[11px] text-amber-600 text-center mt-2">
                OpenAI API key required to embed documents.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Error display */}
      {error && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-sm flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Indexing Summary */}
      {reports.length > 0 && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm mb-6">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-4">
            Indexing Summary
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 mb-6">
            <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl">
              <div className="text-xs text-gray-500">Files</div>
              <div className="text-xl font-bold">{reports.length}</div>
            </div>
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 rounded-xl">
              <div className="text-xs">Indexed</div>
              <div className="text-xl font-bold">{indexedCount}</div>
            </div>
            <div className="p-3 bg-blue-50 dark:bg-blue-950/30 text-blue-800 dark:text-blue-300 rounded-xl">
              <div className="text-xs">Duplicates</div>
              <div className="text-xl font-bold">{duplicateCount}</div>
            </div>
            <div className="p-3 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300 rounded-xl">
              <div className="text-xs">Failed</div>
              <div className="text-xl font-bold">{failedCount}</div>
            </div>
            <div className="p-3 bg-purple-50 dark:bg-purple-950/30 text-purple-800 dark:text-purple-300 rounded-xl">
              <div className="text-xs">Chunks</div>
              <div className="text-xl font-bold">{totalChunks}</div>
            </div>
            <div className="p-3 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 rounded-xl">
              <div className="text-xs">Time (s)</div>
              <div className="text-xl font-bold">{totalSeconds.toFixed(1)}</div>
            </div>
          </div>

          {/* Per-file details accordion */}
          <div className="space-y-3">
            {reports.map((report, idx) => {
              const isOpen = expandedFiles[report.filename] ?? true;
              return (
                <div
                  key={idx}
                  className="border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden"
                >
                  <button
                    onClick={() => toggleExpand(report.filename)}
                    className="w-full flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800/60 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3">
                      {report.status === "indexed" ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                      ) : report.status === "duplicate" ? (
                        <AlertCircle className="w-5 h-5 text-blue-500" />
                      ) : (
                        <AlertCircle className="w-5 h-5 text-rose-500" />
                      )}
                      <div>
                        <span className="font-semibold text-sm text-gray-900 dark:text-white mr-2">
                          {report.filename}
                        </span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full ${
                            report.status === "indexed"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              : report.status === "duplicate"
                              ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
                              : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                          }`}
                        >
                          {report.status}
                        </span>
                      </div>
                    </div>
                    {isOpen ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                  </button>

                  {isOpen && (
                    <div className="p-4 bg-white dark:bg-gray-900 space-y-3 border-t border-gray-100 dark:border-gray-800">
                      <p className="text-xs text-gray-600 dark:text-gray-300">
                        {report.message}
                      </p>

                      {report.stages && report.stages.length > 0 && (
                        <div>
                          <span className="text-xs font-semibold text-gray-500">Pipeline Stages:</span>
                          <PipelineDiagram stages={report.stages} />
                        </div>
                      )}

                      {report.warnings && report.warnings.length > 0 && (
                        <div className="space-y-1">
                          {report.warnings.map((w, wIdx) => (
                            <div
                              key={wIdx}
                              className="text-xs p-2 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-200"
                            >
                              ⚠️ {w}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Privacy note */}
      <div className="flex items-center gap-2 p-3 text-xs text-gray-500 dark:text-gray-400 bg-gray-100/70 dark:bg-gray-900/40 rounded-xl border border-gray-200 dark:border-gray-800">
        <ShieldCheck className="w-4 h-4 text-indigo-500 shrink-0" />
        <span>
          <strong>Privacy Note:</strong> Uploaded files are copied to your local uploads folder. Vectors are generated via OpenAI embeddings API and saved locally in ChromaDB.
        </span>
      </div>
    </div>
  );
}

