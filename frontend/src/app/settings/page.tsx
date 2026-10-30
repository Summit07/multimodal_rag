"use client";

import React, { useState, useEffect } from "react";
import {
  Settings,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Key,
  ShieldAlert,
} from "lucide-react";
import { Header } from "@/components/Header";
import { api, SettingsData } from "@/lib/api";

export default function SettingsPage() {
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Connection test state
  const [testResults, setTestResults] = useState<Record<string, { model: string; ok: boolean; message: string }> | null>(null);
  const [testingConnection, setTestingConnection] = useState<boolean>(false);

  // Rebuild index state
  const [rebuildChunkSize, setRebuildChunkSize] = useState<number>(800);
  const [rebuildChunkOverlap, setRebuildChunkOverlap] = useState<number>(100);
  const [confirmRebuild, setConfirmRebuild] = useState<boolean>(false);
  const [rebuilding, setRebuilding] = useState<boolean>(false);
  const [rebuildStatus, setRebuildStatus] = useState<string | null>(null);

  // Reload state
  const [reloading, setReloading] = useState<boolean>(false);
  const [reloadMsg, setReloadMsg] = useState<string | null>(null);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const res = await api.getSettings();
      setSettings(res);
      setRebuildChunkSize(res.chunk_size || 800);
      setRebuildChunkOverlap(res.chunk_overlap || 100);
    } catch {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleTestConnection = async () => {
    try {
      setTestingConnection(true);
      setTestResults(null);
      const res = await api.testConnection();
      setTestResults(res.results);
    } catch (err: any) {
      setTestResults({
        error: { model: "API", ok: false, message: err.message },
      });
    } finally {
      setTestingConnection(false);
    }
  };

  const handleRebuild = async () => {
    if (!confirmRebuild) return;
    try {
      setRebuilding(true);
      setRebuildStatus("Rebuilding index with current settings…");
      const res = await api.rebuildIndex(rebuildChunkSize, rebuildChunkOverlap);
      setRebuildStatus(res.message);
      setConfirmRebuild(false);
      loadSettings();
    } catch (err: any) {
      setRebuildStatus(`Rebuild error: ${err.message}`);
    } finally {
      setRebuilding(false);
    }
  };

  const handleReload = async () => {
    try {
      setReloading(true);
      const res = await api.reloadSettings();
      setReloadMsg(res.message);
      loadSettings();
    } catch (err: any) {
      setReloadMsg(`Reload failed: ${err.message}`);
    } finally {
      setReloading(false);
    }
  };

  return (
    <div>
      <Header
        title="System Settings"
        subtitle="Models, chunking, storage and maintenance."
        icon="⚙️"
      />

      {/* Configuration Summary */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm mb-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-gray-900 dark:text-white">
              Configuration
            </h2>
            <p className="text-xs text-gray-500">
              Read from environment variables / <code>.env</code>. Secrets are never displayed.
            </p>
          </div>

          <button
            onClick={handleReload}
            disabled={reloading}
            className="px-3.5 py-2 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${reloading ? "animate-spin" : ""}`} />
            <span>Reload Services</span>
          </button>
        </div>

        {reloadMsg && (
          <div className="p-3 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-800 dark:text-indigo-200 text-xs rounded-xl border border-indigo-200 dark:border-indigo-800">
            {reloadMsg}
          </div>
        )}

        {/* Validation Problems */}
        {settings?.problems && settings.problems.length > 0 && (
          <div className="space-y-2">
            {settings.problems.map((p, i) => (
              <div
                key={i}
                className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Configuration: {p}</span>
              </div>
            ))}
          </div>
        )}

        {/* Settings summary table */}
        <div className="border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden text-xs">
          <table className="w-full text-left">
            <thead className="bg-gray-50 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-800 text-gray-500 font-semibold">
              <tr>
                <th className="py-2.5 px-4 w-1/3">Setting</th>
                <th className="py-2.5 px-4">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800 font-mono">
              {settings?.summary &&
                Object.entries(settings.summary).map(([key, value]) => (
                  <tr key={key} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/40">
                    <td className="py-2 px-4 font-sans font-medium text-gray-700 dark:text-gray-300">
                      {key}
                    </td>
                    <td className="py-2 px-4 text-indigo-600 dark:text-indigo-400">
                      {String(value)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* OpenAI Setup Instructions if key missing */}
      {settings && !settings.has_api_key && (
        <div className="bg-white dark:bg-gray-900 border border-amber-200 dark:border-amber-800 rounded-2xl p-6 shadow-sm mb-6 space-y-3">
          <div className="flex items-center gap-2 text-amber-600 font-bold text-sm">
            <Key className="w-4 h-4" />
            <span>Set up your OpenAI API key</span>
          </div>
          <ol className="list-decimal list-inside text-xs text-gray-600 dark:text-gray-300 space-y-1.5 leading-relaxed">
            <li>
              Create an API key at{" "}
              <a
                href="https://platform.openai.com/api-keys"
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 dark:text-indigo-400 underline font-semibold"
              >
                platform.openai.com/api-keys
              </a>{" "}
              and ensure credits/billing are active.
            </li>
            <li>In the project root folder: <code>cp .env.example .env</code></li>
            <li>Edit <code>.env</code> and set <code>OPENAI_API_KEY=sk-...</code></li>
            <li>Click <strong>Reload Services</strong> above or restart the server.</li>
          </ol>
        </div>
      )}

      {/* Connection Test */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm mb-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-gray-900 dark:text-white">
              Test OpenAI Connection
            </h2>
            <p className="text-xs text-gray-500">
              Verify that your API key has access to the configured chat and embedding models
            </p>
          </div>

          <button
            onClick={handleTestConnection}
            disabled={testingConnection || !settings?.has_api_key}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors shadow-sm"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{testingConnection ? "Verifying Models…" : "Run Connection Test"}</span>
          </button>
        </div>

        {testResults && (
          <div className="space-y-2 pt-2">
            {Object.entries(testResults).map(([key, res]) => (
              <div
                key={key}
                className={`p-3 rounded-xl border text-xs flex items-center gap-2.5 ${
                  res.ok
                    ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
                    : "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200"
                }`}
              >
                {res.ok ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />}
                <div>
                  <span className="font-bold">{res.model}: </span>
                  <span>{res.message}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Maintenance & Rebuild */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm mb-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-gray-900 dark:text-white">
            Maintenance & Rebuild
          </h2>
          <p className="text-xs text-gray-500">
            Re-embeds every stored document into a fresh staging collection and swaps it in safely once all succeed.
          </p>
        </div>

        {settings?.model_mismatch && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs rounded-xl">
            ⚠️ <strong>Model mismatch:</strong> Collection holds vectors from <code>{settings.stored_embedding_model}</code>, but <code>.env</code> specifies <code>{settings.embedding_model}</code>. Rebuilding is required.
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-gray-600 dark:text-gray-300 font-medium mb-1">
              Rebuild Chunk Size (tokens):
            </label>
            <input
              type="number"
              min="50"
              max="8000"
              step="50"
              value={rebuildChunkSize}
              onChange={(e) => setRebuildChunkSize(Number(e.target.value))}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-gray-600 dark:text-gray-300 font-medium mb-1">
              Rebuild Chunk Overlap (tokens):
            </label>
            <input
              type="number"
              min="0"
              max="3999"
              step="10"
              value={rebuildChunkOverlap}
              onChange={(e) => setRebuildChunkOverlap(Number(e.target.value))}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl"
            />
          </div>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <label className="flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              checked={confirmRebuild}
              onChange={(e) => setConfirmRebuild(e.target.checked)}
              className="rounded text-indigo-600 focus:ring-indigo-500"
            />
            <span>I understand this re-sends all document text to OpenAI for embedding</span>
          </label>

          <button
            onClick={handleRebuild}
            disabled={!confirmRebuild || rebuilding || !settings?.has_api_key}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl text-xs font-semibold transition-colors shadow-sm"
          >
            {rebuilding ? "Rebuilding Collections…" : "Rebuild Index"}
          </button>
        </div>

        {rebuildStatus && (
          <div className="p-3 bg-gray-50 dark:bg-gray-800 text-xs rounded-xl text-gray-700 dark:text-gray-300 font-mono">
            {rebuildStatus}
          </div>
        )}
      </div>

      {/* Production note */}
      <div className="p-4 bg-gray-100/70 dark:bg-gray-900/40 rounded-xl border border-gray-200 dark:border-gray-800 text-xs text-gray-500 dark:text-gray-400 space-y-1">
        <div className="font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4 text-indigo-500" />
          <span>Production and Multi-User Considerations</span>
        </div>
        <p>
          This application is structured as a single-tenant document knowledge base. For production enterprise deployments, implement user session authentication, server-managed ChromaDB clusters, object storage with virus scanning, and secrets rotation.
        </p>
      </div>
    </div>
  );
}

