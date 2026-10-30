"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  FileText,
  Layers,
  Binary,
  Database,
  Clock,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import { Header } from "@/components/Header";
import { MetricCards, MetricCardItem } from "@/components/MetricCards";
import { PipelineDiagram } from "@/components/PipelineDiagram";
import { api, DashboardData } from "@/lib/api";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getDashboard();
      setData(res);
    } catch (err: any) {
      setError(err.message || "Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const formatDate = (isoString: string | null) => {
    if (!isoString) return "Never";
    try {
      return new Date(isoString).toLocaleString();
    } catch {
      return isoString;
    }
  };

  const metrics: MetricCardItem[] = data
    ? [
        {
          label: "Documents indexed",
          value: data.metrics.documents_indexed,
          hint: `${data.metrics.documents_total - data.metrics.documents_indexed} failed / missing`,
          icon: <FileText className="w-5 h-5 text-indigo-500" />,
        },
        {
          label: "Chunks",
          value: data.metrics.chunks_total.toLocaleString(),
          hint: "from the registry",
          icon: <Layers className="w-5 h-5 text-purple-500" />,
        },
        {
          label: "Embeddings",
          value: data.metrics.embeddings_total.toLocaleString(),
          hint: data.metrics.embedding_model,
          icon: <Binary className="w-5 h-5 text-blue-500" />,
        },
        {
          label: "ChromaDB records",
          value: data.metrics.chroma_records.toLocaleString(),
          hint: data.metrics.collection_name,
          icon: <Database className="w-5 h-5 text-emerald-500" />,
        },
        {
          label: "Last indexing",
          value: formatDate(data.metrics.last_indexed_at),
          hint: "successful run",
          icon: <Clock className="w-5 h-5 text-amber-500" />,
        },
      ]
    : [];

  return (
    <div>
      <Header
        title="Smart Document RAG Assistant"
        subtitle="Upload PDF, Excel, Word and TXT files, watch them become chunks and vectors, then ask questions."
        icon="🤿"
      />

      {/* OpenAI warning banner */}
      {data && !data.openai_ready && (
        <div className="mb-6 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold">OpenAI is not configured yet</p>
            <p className="mt-0.5">
              New documents cannot be indexed and questions cannot be answered. Check{" "}
              <Link href="/settings" className="underline font-semibold hover:text-amber-950 dark:hover:text-amber-100">
                System Settings
              </Link>{" "}
              for setup instructions. Explorer pages can still display any pre-existing records.
            </p>
          </div>
        </div>
      )}

      {/* Error banner */}
      {error && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 flex items-center justify-between">
          <div className="text-sm">
            <span className="font-semibold">Backend Connection Note: </span>
            {error}. Ensure the FastAPI server is running on port 8000.
          </div>
          <button
            onClick={loadData}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-100 dark:bg-rose-900 rounded-lg text-xs font-semibold hover:bg-rose-200 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      )}

      {/* Headline metrics */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6 animate-pulse">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-28 bg-gray-200 dark:bg-gray-800 rounded-xl" />
          ))}
        </div>
      ) : (
        <MetricCards items={metrics} />
      )}

      {/* How the app works section */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm mb-6">
        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
          How the app works
        </h2>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
          <strong>Indexing pipeline</strong> (runs when you upload a document):
        </p>
        <PipelineDiagram />
        <div className="mt-4 p-4 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900 text-xs sm:text-sm text-indigo-900 dark:text-indigo-200 leading-relaxed">
          <strong>Question answering:</strong> Your question → query embedding → nearest chunks in ChromaDB → prompt with those chunks → OpenAI chat model → answer with citations.
        </div>
      </div>

      {/* Indexed documents table */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
              Indexed Documents
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Files currently registered and stored in the vector database
            </p>
          </div>
          <Link
            href="/upload"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs sm:text-sm font-medium transition-colors shadow-sm"
          >
            <span>Upload New</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {data?.documents.length === 0 ? (
          <div className="text-center py-12 border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-xl">
            <FileText className="w-10 h-10 text-gray-400 mx-auto mb-2 opacity-60" />
            <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
              No documents indexed yet
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Sample files are available in `sample_files/` directory.
            </p>
            <Link
              href="/upload"
              className="mt-4 inline-flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
            >
              Go to Upload Documents →
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-600 dark:text-gray-300">
              <thead className="bg-gray-50 dark:bg-gray-800/60 text-xs uppercase font-semibold text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-gray-800">
                <tr>
                  <th className="py-3 px-4">File</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Chunks</th>
                  <th className="py-3 px-4">Units</th>
                  <th className="py-3 px-4">Embedding Model</th>
                  <th className="py-3 px-4">Indexed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {data?.documents.map((doc) => (
                  <tr key={doc.document_id} className="hover:bg-gray-50/60 dark:hover:bg-gray-800/40">
                    <td className="py-3 px-4 font-medium text-gray-900 dark:text-white">
                      {doc.filename}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                        {doc.document_type}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          doc.status === "indexed"
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : doc.status === "failed"
                            ? "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                            : "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
                        }`}
                      >
                        {doc.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs">{doc.chunk_count}</td>
                    <td className="py-3 px-4 text-xs">
                      {Object.entries(doc.units || {})
                        .map(([k, v]) => `${v} ${k}`)
                        .join(", ") || "—"}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-gray-500">
                      {doc.embedding_model || "—"}
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-500">
                      {formatDate(doc.indexed_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Privacy note */}
      <div className="flex items-center gap-2 p-3 text-xs text-gray-500 dark:text-gray-400 bg-gray-100/70 dark:bg-gray-900/40 rounded-xl border border-gray-200 dark:border-gray-800">
        <ShieldCheck className="w-4 h-4 text-indigo-500 shrink-0" />
        <span>
          <strong>Privacy Note:</strong> All files and ChromaDB vectors are stored locally on your disk. Only chunk text and questions are sent to OpenAI for embedding and generation.
        </span>
      </div>
    </div>
  );
}

