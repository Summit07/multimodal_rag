"use client";

import React, { useState } from "react";
import {
  Search,
  Sliders,
  Sparkles,
  Info,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Header } from "@/components/Header";
import { api, RetrievalDiagnoseResponse } from "@/lib/api";

export default function RetrievalPage() {
  const [question, setQuestion] = useState<string>("");
  const [topK, setTopK] = useState<number>(5);
  const [useThreshold, setUseThreshold] = useState<boolean>(false);
  const [minSimilarity, setMinSimilarity] = useState<number>(0.3);

  const [loading, setLoading] = useState<boolean>(false);
  const [data, setData] = useState<RetrievalDiagnoseResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandedChunks, setExpandedChunks] = useState<Record<string, boolean>>({});

  const handleRunRetrieval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;

    try {
      setLoading(true);
      setError(null);
      const res = await api.diagnoseRetrieval({
        question: question.trim(),
        top_k: topK,
        min_similarity: useThreshold ? minSimilarity : null,
      });
      setData(res);
    } catch (err: any) {
      setError(err.message || "Retrieval diagnostics failed");
    } finally {
      setLoading(false);
    }
  };

  const toggleChunk = (id: string) => {
    setExpandedChunks((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div>
      <Header
        title="Search and Retrieval"
        subtitle="Inspect every step from your question to the context sent to the LLM."
        icon="🔎"
      />

      {/* Explanation card */}
      <div className="mb-6 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm text-xs text-gray-600 dark:text-gray-300 space-y-2">
        <div className="flex items-center gap-2 font-bold text-gray-900 dark:text-white">
          <Info className="w-4 h-4 text-indigo-500" />
          <span>Semantic search vs keyword search</span>
        </div>
        <p>
          • <strong>Keyword search</strong> looks for the exact words. Searching &quot;course cost&quot; will not match a chunk that only mentions &quot;fee&quot;.
        </p>
        <p>
          • <strong>Semantic search</strong> compares meaning. The question is embedded into a vector with the same model, and ChromaDB finds chunks whose vectors are closest.
        </p>
        <p>
          • <strong>Distance vs similarity:</strong> Uses the <strong>cosine</strong> distance metric. ChromaDB returns <code className="bg-gray-100 dark:bg-gray-800 px-1 py-0.5 rounded">distance = 1 - cosine similarity</code>. The app converts this to <code className="bg-gray-100 dark:bg-gray-800 px-1 py-0.5 rounded">similarity = 1 - distance</code>.
        </p>
      </div>

      {/* Query Form */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm mb-6 space-y-4">
        <form onSubmit={handleRunRetrieval} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Question to diagnose
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="What is the duration of the Python Full Stack course?"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs sm:text-sm outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-1">
            <div>
              <div className="flex justify-between font-medium mb-1">
                <span>Top K chunks:</span>
                <span className="font-bold text-indigo-600 dark:text-indigo-400 font-mono">{topK}</span>
              </div>
              <input
                type="range"
                min="1"
                max="20"
                value={topK}
                onChange={(e) => setTopK(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div>
              <label className="flex items-center gap-2 cursor-pointer font-medium mt-1">
                <input
                  type="checkbox"
                  checked={useThreshold}
                  onChange={(e) => setUseThreshold(e.target.checked)}
                  className="rounded text-indigo-600 focus:ring-indigo-500"
                />
                <span>Enable Similarity Threshold</span>
              </label>
              <span className="text-[10px] text-gray-400 block mt-1">
                Drop chunks below minimum similarity
              </span>
            </div>

            <div>
              <div className="flex justify-between font-medium mb-1">
                <span>Min Cosine Similarity:</span>
                <span className="font-bold text-indigo-600 dark:text-indigo-400 font-mono">
                  {useThreshold ? minSimilarity.toFixed(2) : "Disabled"}
                </span>
              </div>
              <input
                type="range"
                min="0.0"
                max="1.0"
                step="0.05"
                disabled={!useThreshold}
                value={minSimilarity}
                onChange={(e) => setMinSimilarity(Number(e.target.value))}
                className="w-full accent-indigo-600 disabled:opacity-40"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={!question.trim() || loading}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors shadow-sm"
          >
            <Sparkles className="w-4 h-4" />
            <span>{loading ? "Embedding & Querying…" : "Run Retrieval"}</span>
          </button>
        </form>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs">
          ⚠️ {error}
        </div>
      )}

      {/* Results */}
      {data && (
        <div className="space-y-6">
          {/* 1. Query Metrics */}
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm">
            <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider mb-4">
              1 · Query Telemetry
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl">
                <span className="text-gray-400">Embedding Dimension</span>
                <div className="text-xl font-bold font-mono text-gray-900 dark:text-white mt-1">
                  {data.query.query_dimension}
                </div>
              </div>
              <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl">
                <span className="text-gray-400">Requested Top K</span>
                <div className="text-xl font-bold font-mono text-gray-900 dark:text-white mt-1">
                  {data.query.top_k}
                </div>
              </div>
              <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl">
                <span className="text-gray-400">Distance Metric</span>
                <div className="text-xl font-bold font-mono text-gray-900 dark:text-white mt-1">
                  {data.query.metric}
                </div>
              </div>
              <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl">
                <span className="text-gray-400">Passed Threshold</span>
                <div className="text-xl font-bold font-mono text-indigo-600 dark:text-indigo-400 mt-1">
                  {data.query.passed_threshold} / {data.query.passed_threshold + data.query.filtered_out}
                </div>
              </div>
            </div>
            <div className="mt-3 text-xs text-gray-500 font-mono">
              Embedding model: <code>{data.query.embedding_model}</code>
            </div>
          </div>

          {/* 2. Diagnostics */}
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm">
            <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider mb-3">
              2 · Diagnostics
            </h2>
            {data.diagnostics.length > 0 ? (
              <div className="space-y-2">
                {data.diagnostics.map((diag, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>{diag}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>The top results look relevant: good cosine similarity and keyword matches appear in the chunks.</span>
              </div>
            )}
          </div>

          {/* 3. Retrieved chunks */}
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
              3 · Retrieved Semantic Chunks ({data.retrieved_chunks.length})
            </h2>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 text-gray-500">
                  <tr>
                    <th className="p-2.5">Rank</th>
                    <th className="p-2.5">Chunk ID</th>
                    <th className="p-2.5">Source</th>
                    <th className="p-2.5">Distance</th>
                    <th className="p-2.5">Cosine Similarity</th>
                    <th className="p-2.5">Keyword Overlap</th>
                    <th className="p-2.5">Sent to LLM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {data.retrieved_chunks.map((c) => (
                    <tr key={c.chunk_id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40">
                      <td className="p-2.5 font-bold font-mono">#{c.rank}</td>
                      <td className="p-2.5 font-mono text-indigo-600 dark:text-indigo-400 font-semibold">{c.chunk_id}</td>
                      <td className="p-2.5">{c.citation}</td>
                      <td className="p-2.5 font-mono text-gray-500">{c.distance}</td>
                      <td className="p-2.5 font-mono font-semibold">
                        {c.similarity !== null && c.similarity !== undefined ? `${(c.similarity * 100).toFixed(1)}%` : "—"}
                      </td>
                      <td className="p-2.5 font-mono">{(c.keyword_overlap * 100).toFixed(0)}%</td>
                      <td className="p-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            c.sent_to_llm
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                          }`}
                        >
                          {c.sent_to_llm ? "Yes" : "Filtered out"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Expandable Chunk Cards */}
            <div className="space-y-2 pt-2">
              {data.retrieved_chunks.map((c) => {
                const isOpen = expandedChunks[c.chunk_id];
                return (
                  <div
                    key={c.chunk_id}
                    className="border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden text-xs bg-gray-50/40 dark:bg-gray-800/30"
                  >
                    <button
                      onClick={() => toggleChunk(c.chunk_id)}
                      className="w-full p-3 flex items-center justify-between hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-indigo-600 dark:text-indigo-400 font-mono">#{c.rank}</span>
                        <span className="font-semibold text-gray-800 dark:text-gray-200">{c.citation}</span>
                        <span className="text-[10px] text-gray-400 font-mono">({c.chunk_id})</span>
                      </div>
                      {isOpen ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                    </button>
                    {isOpen && (
                      <div className="p-4 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 font-mono text-xs whitespace-pre-wrap leading-relaxed text-gray-700 dark:text-gray-300">
                        {c.text}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4. Keyword search comparison */}
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
              4 · Keyword Search, For Comparison
            </h2>

            {data.keyword_hits.length === 0 ? (
              <div className="text-xs text-gray-400 py-4">No keyword matches found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 text-gray-500">
                    <tr>
                      <th className="p-2.5">Matches</th>
                      <th className="p-2.5">Chunk ID</th>
                      <th className="p-2.5">Source</th>
                      <th className="p-2.5">In Semantic Search?</th>
                      <th className="p-2.5">Text Preview</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {data.keyword_hits.map((k) => (
                      <tr key={k.chunk_id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40">
                        <td className="p-2.5 font-bold font-mono text-indigo-600 dark:text-indigo-400">{k.keyword_matches}</td>
                        <td className="p-2.5 font-mono">{k.chunk_id}</td>
                        <td className="p-2.5">{k.citation}</td>
                        <td className="p-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              k.in_semantic_search
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400"
                            }`}
                          >
                            {k.in_semantic_search ? "Yes" : "No"}
                          </span>
                        </td>
                        <td className="p-2.5 text-gray-600 dark:text-gray-300 truncate max-w-sm">
                          {k.text}
                        </td>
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
  );
}

