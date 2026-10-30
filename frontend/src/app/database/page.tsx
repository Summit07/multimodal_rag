"use client";

import React, { useState, useEffect } from "react";
import {
  Database,
  RefreshCw,
  Trash2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
} from "lucide-react";
import { Header } from "@/components/Header";
import { api, DatabaseRecordsResponse } from "@/lib/api";

export default function DatabaseExplorerPage() {
  const [data, setData] = useState<DatabaseRecordsResponse | null>(null);
  const [selectedDocId, setSelectedDocId] = useState<string>("all");
  const [page, setPage] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [inspectRecordId, setInspectRecordId] = useState<string>("");

  // Deletion state
  const [deleteDocTarget, setDeleteDocTarget] = useState<string>("");
  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState<boolean>(false);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState<boolean>(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const loadRecords = async (docId = selectedDocId, p = page) => {
    try {
      setLoading(true);
      const res = await api.getDatabaseRecords(docId === "all" ? undefined : docId, p, 25);
      setData(res);
      if (res.records.length > 0) {
        setInspectRecordId(res.records[0].chunk_id);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecords(selectedDocId, page);
  }, [selectedDocId, page]);

  const handleDeleteOne = async () => {
    if (!deleteDocTarget || !confirmDeleteDoc) return;
    try {
      const res = await api.deleteDocument(deleteDocTarget);
      setActionMessage(`Document deleted. Removed ${res.removed_records} vector records.`);
      setConfirmDeleteDoc(false);
      setDeleteDocTarget("");
      loadRecords();
    } catch (err: any) {
      setActionMessage(`Error: ${err.message}`);
    }
  };

  const handleDeleteAll = async () => {
    if (!confirmDeleteAll) return;
    try {
      await api.deleteAllDatabase();
      setActionMessage("All database records and collections reset successfully.");
      setConfirmDeleteAll(false);
      loadRecords();
    } catch (err: any) {
      setActionMessage(`Error: ${err.message}`);
    }
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.total_records / 25)) : 1;
  const inspectedRecord = data?.records.find((r) => r.chunk_id === inspectRecordId);

  return (
    <div>
      <Header
        title="ChromaDB Explorer"
        subtitle="What is really stored in the vector database."
        icon="🗄️"
      />

      {/* Top headline metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <div className="p-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl shadow-sm">
          <span className="text-xs text-gray-500 font-semibold uppercase">Collection</span>
          <div className="text-xl font-bold text-gray-900 dark:text-white mt-1 truncate" title={data?.collection_name}>
            {data?.collection_name || "—"}
          </div>
          <span className="text-xs text-gray-400 font-mono truncate block" title={data?.persist_directory}>
            {data?.persist_directory || ""}
          </span>
        </div>
        <div className="p-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl shadow-sm">
          <span className="text-xs text-gray-500 font-semibold uppercase">Records</span>
          <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
            {data?.collection_total.toLocaleString() || 0}
          </div>
          <span className="text-xs text-gray-400">total chunks stored</span>
        </div>
        <div className="p-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl shadow-sm">
          <span className="text-xs text-gray-500 font-semibold uppercase">Distance Metric</span>
          <div className="text-xl font-bold text-gray-900 dark:text-white font-mono mt-1">
            {data?.distance_metric || "cosine"}
          </div>
          <span className="text-xs text-gray-400">similarity = 1 - distance</span>
        </div>
        <div className="p-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl shadow-sm">
          <span className="text-xs text-gray-500 font-semibold uppercase">Dimension</span>
          <div className="text-2xl font-bold text-gray-900 dark:text-white mt-1">
            {data?.stored_dimension || "—"}
          </div>
          <span className="text-xs text-gray-400 font-mono truncate block">
            {data?.stored_embedding_model || "—"}
          </span>
        </div>
      </div>

      {actionMessage && (
        <div className="mb-6 p-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200 text-xs flex items-center justify-between">
          <span>{actionMessage}</span>
          <button onClick={() => setActionMessage(null)} className="text-indigo-500 font-bold">×</button>
        </div>
      )}

      {/* Main Browse Section */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm mb-6 space-y-4">
        {/* Filter bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="w-full sm:w-80">
            <label className="block text-xs font-semibold text-gray-500 mb-1">Filter by source document</label>
            <select
              value={selectedDocId}
              onChange={(e) => {
                setSelectedDocId(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs outline-none"
            >
              <option value="all">All Documents</option>
              {data?.sources.map((s) => (
                <option key={s.document_id} value={s.document_id}>
                  {s.name} ({s.document_id})
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => loadRecords()}
            className="w-full sm:w-auto px-4 py-2 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors self-end"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        {/* Records table */}
        {loading ? (
          <div className="py-12 text-center text-xs text-gray-400">Loading records…</div>
        ) : !data || data.records.length === 0 ? (
          <div className="py-12 text-center text-xs text-gray-400">
            The collection is empty. Upload documents on the Upload Documents page.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 text-gray-500">
                  <tr>
                    <th className="p-2.5">Chunk ID</th>
                    <th className="p-2.5">Source</th>
                    <th className="p-2.5">Idx</th>
                    <th className="p-2.5">Page/Sheet</th>
                    <th className="p-2.5">Tokens</th>
                    <th className="p-2.5">Vector Preview</th>
                    <th className="p-2.5">Text</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {data.records.map((r) => (
                    <tr
                      key={r.chunk_id}
                      onClick={() => setInspectRecordId(r.chunk_id)}
                      className={`cursor-pointer transition-colors ${
                        inspectRecordId === r.chunk_id
                          ? "bg-indigo-50/70 dark:bg-indigo-950/30"
                          : "hover:bg-gray-50 dark:hover:bg-gray-800/40"
                      }`}
                    >
                      <td className="p-2.5 font-mono text-indigo-600 dark:text-indigo-400 font-semibold">{r.chunk_id}</td>
                      <td className="p-2.5 truncate max-w-[120px]">{r.metadata.source_file || "—"}</td>
                      <td className="p-2.5 font-mono">{r.metadata.chunk_index ?? "—"}</td>
                      <td className="p-2.5 text-gray-500">
                        {r.metadata.page_number ? `p.${r.metadata.page_number}` : r.metadata.sheet_name || "—"}
                      </td>
                      <td className="p-2.5 font-mono">{r.metadata.token_count ?? "—"}</td>
                      <td className="p-2.5 font-mono text-gray-400">
                        [{r.embedding_preview.slice(0, 3).join(", ")}…]
                      </td>
                      <td className="p-2.5 truncate max-w-xs text-gray-700 dark:text-gray-300">
                        {r.text}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between text-xs text-gray-500 pt-2 border-t border-gray-100 dark:border-gray-800">
              <span>
                Showing {data.records.length} of {data.total_records} record(s).
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-mono">
                  {page} / {totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="p-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Record Inspector Card */}
        {inspectedRecord && (
          <div className="mt-6 p-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/40 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-700 dark:text-gray-300">
                Inspecting Record: <code className="text-indigo-600 dark:text-indigo-400">{inspectedRecord.chunk_id}</code>
              </span>
              <span className="text-[11px] text-gray-400">{inspectedRecord.dimension} dimensions</span>
            </div>

            <div className="p-3 bg-white dark:bg-gray-900 rounded-lg text-xs font-mono text-gray-800 dark:text-gray-200 whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto border border-gray-200 dark:border-gray-700">
              {inspectedRecord.text}
            </div>

            <pre className="p-3 bg-gray-900 text-gray-200 rounded-lg text-[11px] overflow-x-auto font-mono">
              {JSON.stringify(inspectedRecord.metadata, null, 2)}
            </pre>
          </div>
        )}
      </div>

      {/* Danger Zone */}
      <div className="bg-white dark:bg-gray-900 border border-rose-200 dark:border-rose-900/60 rounded-2xl p-6 shadow-sm space-y-6">
        <div>
          <h3 className="text-sm font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1.5 uppercase tracking-wider">
            <Trash2 className="w-4 h-4" />
            <span>Danger Zone</span>
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Safely delete individual indexed documents or clear the entire vector database
          </p>
        </div>

        {/* Delete single document */}
        <div className="p-4 rounded-xl bg-rose-50/40 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/40 space-y-3">
          <div className="text-xs font-semibold text-gray-900 dark:text-gray-200">
            Remove one document (chunks, vectors, registry entry, trace and stored upload)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={deleteDocTarget}
              onChange={(e) => setDeleteDocTarget(e.target.value)}
              className="px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs outline-none"
            >
              <option value="">Select document to delete…</option>
              {data?.sources.map((s) => (
                <option key={s.document_id} value={s.document_id}>
                  {s.name} ({s.document_id})
                </option>
              ))}
            </select>

            <div className="flex items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmDeleteDoc}
                  onChange={(e) => setConfirmDeleteDoc(e.target.checked)}
                  className="rounded text-rose-600 focus:ring-rose-500"
                />
                <span>Confirm delete</span>
              </label>

              <button
                onClick={handleDeleteOne}
                disabled={!deleteDocTarget || !confirmDeleteDoc}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white rounded-xl text-xs font-semibold transition-colors"
              >
                Delete Document
              </button>
            </div>
          </div>
        </div>

        {/* Delete all */}
        <div className="p-4 rounded-xl bg-rose-50/40 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              Reset entire collection and registry
            </div>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Permanently purges all chunks, vectors, and documents from ChromaDB.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmDeleteAll}
                onChange={(e) => setConfirmDeleteAll(e.target.checked)}
                className="rounded text-rose-600 focus:ring-rose-500"
              />
              <span>I understand</span>
            </label>

            <button
              onClick={handleDeleteAll}
              disabled={!confirmDeleteAll}
              className="px-4 py-2 bg-rose-700 hover:bg-rose-800 disabled:opacity-40 text-white rounded-xl text-xs font-semibold transition-colors"
            >
              Reset Database
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

