"use client";

import React, { useState, useEffect } from "react";
import {
  Binary,
  Layers,
  Search,
  Sparkles,
  Info,
  Maximize2,
  Minimize2,
  RefreshCw,
} from "lucide-react";
import { Header } from "@/components/Header";
import { api, PcaResponse, VectorDetail } from "@/lib/api";

export default function EmbeddingsPage() {
  const [summary, setSummary] = useState<{
    stored_vectors: number;
    dimension: number | null;
    embedding_model: string;
    files: string[];
    openai_ready: boolean;
  } | null>(null);

  // Single vector state
  const [selectedFile, setSelectedFile] = useState<string>("");
  const [selectedChunkIdx, setSelectedChunkIdx] = useState<number>(0);
  const [vectorDetail, setVectorDetail] = useState<VectorDetail | null>(null);
  const [showFullVector, setShowFullVector] = useState<boolean>(false);

  // PCA map state
  const [pcaData, setPcaData] = useState<PcaResponse | null>(null);
  const [questionInput, setQuestionInput] = useState<string>("");
  const [pcaLoading, setPcaLoading] = useState<boolean>(false);
  const [hoveredPoint, setHoveredPoint] = useState<any | null>(null);

  useEffect(() => {
    loadSummary();
  }, []);

  const loadSummary = async () => {
    try {
      const res = await api.getEmbeddingsSummary();
      setSummary(res);
      if (res.files && res.files.length > 0) {
        setSelectedFile(res.files[0]);
        loadVector(res.files[0], 0);
      }
      loadPca();
    } catch {}
  };

  const loadVector = async (file: string, idx: number) => {
    try {
      const res = await api.getSingleVector(file, idx);
      setVectorDetail(res);
    } catch {
      setVectorDetail(null);
    }
  };

  const loadPca = async (question?: string) => {
    try {
      setPcaLoading(true);
      const res = await api.getEmbeddingsPca(question);
      setPcaData(res);
    } catch {
      setPcaData(null);
    } finally {
      setPcaLoading(false);
    }
  };

  const handleFileChange = (file: string) => {
    setSelectedFile(file);
    setSelectedChunkIdx(0);
    loadVector(file, 0);
  };

  const handleChunkChange = (idx: number) => {
    setSelectedChunkIdx(idx);
    loadVector(selectedFile, idx);
  };

  const handleQuestionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadPca(questionInput);
  };

  // Color generator for documents on the PCA canvas
  const getFileColor = (file: string) => {
    const colors = [
      "#4F46E5", // indigo
      "#059669", // emerald
      "#D97706", // amber
      "#DC2626", // red
      "#7C3AED", // purple
      "#2563EB", // blue
      "#DB2777", // pink
    ];
    let hash = 0;
    for (let i = 0; i < file.length; i++) hash = file.charCodeAt(i) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
  };

  // Compute bounding box for PCA canvas
  const points = pcaData?.points || [];
  const qPoint = pcaData?.question_point && !pcaData.question_point.error ? pcaData.question_point : null;
  const allX = [...points.map((p) => p.x), ...(qPoint ? [qPoint.x!] : [])];
  const allY = [...points.map((p) => p.y), ...(qPoint ? [qPoint.y!] : [])];

  const minX = allX.length ? Math.min(...allX) : 0;
  const maxX = allX.length ? Math.max(...allX) : 1;
  const minY = allY.length ? Math.min(...allY) : 0;
  const maxY = allY.length ? Math.max(...allY) : 1;

  const padX = (maxX - minX) * 0.15 || 0.5;
  const padY = (maxY - minY) * 0.15 || 0.5;

  const toCanvasX = (val: number) => {
    const range = (maxX + padX) - (minX - padX);
    return range ? ((val - (minX - padX)) / range) * 100 : 50;
  };

  const toCanvasY = (val: number) => {
    const range = (maxY + padY) - (minY - padY);
    return range ? 100 - ((val - (minY - padY)) / range) * 100 : 50;
  };

  return (
    <div>
      <Header
        title="Embedding Explorer"
        subtitle="Look inside the vectors that represent your chunks."
        icon="🔢"
      />

      {/* Explanatory card */}
      <div className="mb-6 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm text-xs text-gray-600 dark:text-gray-300 leading-relaxed space-y-2">
        <div className="flex items-center gap-2 font-bold text-gray-900 dark:text-white">
          <Info className="w-4 h-4 text-indigo-500" />
          <span>What is an embedding & why store vectors?</span>
        </div>
        <p>
          <strong>What is an embedding?</strong> A list of numbers (a <em>vector</em>) that captures the semantic meaning of text. In OpenAI&apos;s <code className="bg-indigo-50 dark:bg-indigo-950 px-1 py-0.5 rounded font-mono">text-embedding-3-small</code>, each chunk becomes 1,536 floating-point numbers. Chunks about similar ideas point in similar directions.
        </p>
        <p>
          <strong>Why store vectors?</strong> Pre-computing vectors into ChromaDB means that asking a question only requires <strong>one</strong> new embedding API call instead of re-embedding every chunk in your documents.
        </p>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="p-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl shadow-sm">
          <span className="text-xs text-gray-500 font-semibold uppercase">Stored Vectors</span>
          <div className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
            {summary?.stored_vectors.toLocaleString() || 0}
          </div>
          <span className="text-xs text-gray-400">in ChromaDB collection</span>
        </div>
        <div className="p-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl shadow-sm">
          <span className="text-xs text-gray-500 font-semibold uppercase">Vector Dimension</span>
          <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
            {summary?.dimension || "—"}
          </div>
          <span className="text-xs text-gray-400">float numbers per vector</span>
        </div>
        <div className="p-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl shadow-sm">
          <span className="text-xs text-gray-500 font-semibold uppercase">Embedding Model</span>
          <div className="text-xl font-bold text-gray-900 dark:text-white font-mono mt-1 truncate" title={summary?.embedding_model}>
            {summary?.embedding_model || "—"}
          </div>
          <span className="text-xs text-gray-400">OpenAI Embeddings</span>
        </div>
      </div>

      {/* Single Vector Inspection */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm mb-6 space-y-4">
        <h2 className="text-base font-bold text-gray-900 dark:text-white">
          Inspect one chunk&apos;s vector
        </h2>

        {/* Document & chunk selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Source Document</label>
            <select
              value={selectedFile}
              onChange={(e) => handleFileChange(e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs outline-none"
            >
              {summary?.files.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">
              Chunk Index (0 to {(vectorDetail?.total_chunks_in_file || 1) - 1})
            </label>
            <input
              type="number"
              min="0"
              max={(vectorDetail?.total_chunks_in_file || 1) - 1}
              value={selectedChunkIdx}
              onChange={(e) => handleChunkChange(Math.max(0, Number(e.target.value)))}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs outline-none font-mono"
            />
          </div>
        </div>

        {vectorDetail && (
          <div className="space-y-4 pt-2">
            {/* Text preview */}
            <div className="p-4 bg-gray-50 dark:bg-gray-800/60 rounded-xl border border-gray-200 dark:border-gray-700">
              <span className="text-xs font-semibold text-gray-500 block mb-1">
                Chunk Text ({vectorDetail.chunk_id}):
              </span>
              <p className="text-xs font-mono text-gray-700 dark:text-gray-300 whitespace-pre-wrap line-clamp-3">
                {vectorDetail.text}
              </p>
            </div>

            {/* Vector metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl text-xs">
                <span className="text-gray-400">Dimensions:</span>
                <span className="font-bold text-gray-900 dark:text-white ml-1 font-mono">
                  {vectorDetail.dimension}
                </span>
              </div>
              <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl text-xs">
                <span className="text-gray-400">L2 Norm:</span>
                <span className="font-bold text-indigo-600 dark:text-indigo-400 ml-1 font-mono" title="OpenAI embeddings are normalised to length ≈ 1">
                  {vectorDetail.l2_norm.toFixed(4)}
                </span>
              </div>
              <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl text-xs">
                <span className="text-gray-400">Min / Max:</span>
                <span className="font-bold text-gray-900 dark:text-white ml-1 font-mono">
                  {vectorDetail.min_value.toFixed(3)} / {vectorDetail.max_value.toFixed(3)}
                </span>
              </div>
            </div>

            {/* First 10 preview */}
            <div>
              <span className="text-xs font-semibold text-gray-500 block mb-1">
                First 10 values:
              </span>
              <div className="p-3 bg-gray-900 text-gray-100 rounded-xl font-mono text-xs overflow-x-auto">
                [{vectorDetail.first_10.join(", ")}…]
              </div>
            </div>

            {/* Full vector toggle */}
            <div>
              <button
                onClick={() => setShowFullVector(!showFullVector)}
                className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold hover:underline flex items-center gap-1"
              >
                {showFullVector ? "Hide Complete Vector" : "Show Complete 1,536-Dimensional Vector"}
              </button>

              {showFullVector && (
                <div className="mt-3 max-h-60 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-mono">
                  <table className="w-full text-left">
                    <thead className="bg-gray-100 dark:bg-gray-800 text-gray-500 sticky top-0">
                      <tr>
                        <th className="p-2">Dimension Index</th>
                        <th className="p-2">Floating-point Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {vectorDetail.full_vector.map((val, idx) => (
                        <tr key={idx} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                          <td className="p-2 text-gray-400">#{idx}</td>
                          <td className="p-2 text-indigo-600 dark:text-indigo-400">{val.toFixed(6)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 2D PCA Map */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm space-y-4">
        <div>
          <h2 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <span>2D Map of all chunks (PCA)</span>
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            ⚠️ Squeezes 1,536 dimensions into 2 using Principal Component Analysis for 2D visualization. Distances are visual hints; full retrieval uses the complete vectors.
          </p>
        </div>

        {/* Question projection form */}
        <form onSubmit={handleQuestionSubmit} className="flex gap-2">
          <input
            type="text"
            placeholder="Place a question on the map (e.g., What is the course fee?)"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            className="flex-1 px-3.5 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={pcaLoading || !questionInput.trim() || !summary?.openai_ready}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Project Question</span>
          </button>
        </form>

        {/* 2D Interactive Canvas */}
        {points.length < 3 ? (
          <div className="py-12 text-center text-xs text-gray-400">
            At least 3 stored chunks are needed for a PCA projection.
          </div>
        ) : (
          <div className="relative border border-gray-200 dark:border-gray-800 rounded-xl bg-gray-50/50 dark:bg-gray-950/40 p-4 h-96 overflow-hidden">
            {/* Scatter points */}
            {points.map((p, idx) => {
              const cx = toCanvasX(p.x);
              const cy = toCanvasY(p.y);
              const color = getFileColor(p.source);
              return (
                <div
                  key={idx}
                  onMouseEnter={() => setHoveredPoint(p)}
                  onMouseLeave={() => setHoveredPoint(null)}
                  style={{
                    left: `${cx}%`,
                    top: `${cy}%`,
                    backgroundColor: color,
                  }}
                  className="absolute w-3.5 h-3.5 rounded-full -translate-x-1/2 -translate-y-1/2 cursor-pointer shadow-md hover:scale-150 transition-transform"
                />
              );
            })}

            {/* Projected Question point */}
            {qPoint && (
              <div
                style={{
                  left: `${toCanvasX(qPoint.x!)}%`,
                  top: `${toCanvasY(qPoint.y!)}%`,
                }}
                className="absolute w-5 h-5 bg-rose-500 border-2 border-white dark:border-gray-900 rounded-full -translate-x-1/2 -translate-y-1/2 cursor-pointer shadow-lg animate-pulse flex items-center justify-center text-[10px] text-white font-bold"
                title={`Question: "${qPoint.text}"`}
              >
                ?
              </div>
            )}

            {/* Hover tooltip */}
            {hoveredPoint && (
              <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:max-w-md p-3 rounded-xl bg-white/95 dark:bg-gray-900/95 backdrop-blur-xs border border-gray-200 dark:border-gray-700 shadow-lg text-xs pointer-events-none">
                <div className="flex items-center justify-between font-bold text-gray-900 dark:text-white mb-1">
                  <span>{hoveredPoint.source}</span>
                  <span className="font-mono text-indigo-600 dark:text-indigo-400 text-[11px]">{hoveredPoint.chunk_id}</span>
                </div>
                <p className="text-gray-600 dark:text-gray-300 line-clamp-2">
                  {hoveredPoint.preview}
                </p>
                <div className="text-[10px] text-gray-400 mt-1 font-mono">
                  Coordinates: ({hoveredPoint.x.toFixed(2)}, {hoveredPoint.y.toFixed(2)})
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

