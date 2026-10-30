"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Puzzle,
  ChevronLeft,
  ChevronRight,
  Filter,
  Search,
  FileText,
  Info,
  Hash,
  BookOpen,
} from "lucide-react";
import { Header } from "@/components/Header";
import { api, ChunksResponse, ChunkItem } from "@/lib/api";

export default function ChunksPage() {
  const [data, setData] = useState<ChunksResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Filters
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [search, setSearch] = useState<string>("");
  const [selectedPage, setSelectedPage] = useState<string>("");
  const [selectedSheet, setSelectedSheet] = useState<string>("");

  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [showExplanation, setShowExplanation] = useState<boolean>(false);

  const fetchChunks = async () => {
    try {
      setLoading(true);
      const res = await api.getChunks({
        files: selectedFiles.length > 0 ? selectedFiles : undefined,
        types: selectedTypes.length > 0 ? selectedTypes : undefined,
        search: search.trim() || undefined,
        page: selectedPage ? Number(selectedPage) : undefined,
        sheet: selectedSheet || undefined,
      });
      setData(res);
      setCurrentIndex(0);
    } catch {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchChunks();
  }, [selectedFiles, selectedTypes, search, selectedPage, selectedSheet]);

  const currentChunk: ChunkItem | undefined = data?.chunks[currentIndex];

  // Render highlighted text with previous overlap in yellow and next overlap in blue
  const renderHighlightedText = (chunk: ChunkItem) => {
    const text = chunk.text.trim();
    const prefix = chunk.overlap_prefix || "";
    const suffix = chunk.overlap_suffix || "";

    const start = prefix && text.startsWith(prefix) ? prefix.length : 0;
    const end =
      suffix && text.endsWith(suffix) && text.length - suffix.length >= start
        ? text.length - suffix.length
        : text.length;

    const prevPart = text.slice(0, start);
    const midPart = text.slice(start, end);
    const nextPart = text.slice(end);

    return (
      <div className="chunk-text font-mono text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">
        {prevPart && (
          <mark className="prev" title="Overlap with previous chunk">
            {prevPart}
          </mark>
        )}
        <span>{midPart}</span>
        {nextPart && (
          <mark className="next" title="Overlap with next chunk">
            {nextPart}
          </mark>
        )}
      </div>
    );
  };

  return (
    <div>
      <Header
        title="Chunk Explorer"
        subtitle="Inspect every chunk, its metadata, token count and overlap."
        icon="🧩"
      />

      {/* Explanatory banner */}
      <div className="mb-6 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
        <button
          onClick={() => setShowExplanation(!showExplanation)}
          className="w-full flex items-center justify-between text-left text-sm font-semibold text-gray-800 dark:text-gray-200"
        >
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-indigo-500" />
            <span>💡 What is chunk overlap? (illustrative example)</span>
          </div>
          <span className="text-xs text-indigo-600 dark:text-indigo-400">
            {showExplanation ? "Hide" : "Show"}
          </span>
        </button>

        {showExplanation && (
          <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800 text-xs text-gray-600 dark:text-gray-300 space-y-2">
            <p>
              <strong>Original text:</strong> “RAG retrieves relevant documents and supplies them as context to a language model.”
            </p>
            <p className="chunk-text">
              <strong>Chunk 1:</strong> “RAG retrieves relevant documents and <mark className="next">supplies them</mark>”
            </p>
            <p className="chunk-text">
              <strong>Chunk 2:</strong> “<mark className="prev">supplies them</mark> as context to a language model.”
            </p>
            <p className="text-[11px] text-gray-500">
              The highlighted words appear in both chunks. That overlap keeps ideas readable without cutting them in half across chunk boundaries.
            </p>
          </div>
        )}
      </div>

      {/* Filters bar */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm mb-6 space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold text-gray-700 dark:text-gray-300 uppercase">
          <Filter className="w-4 h-4 text-indigo-500" />
          <span>Filters</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Search box */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
            <input
              type="text"
              placeholder="Search chunk text…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Source files */}
          <select
            value={selectedFiles[0] || ""}
            onChange={(e) => setSelectedFiles(e.target.value ? [e.target.value] : [])}
            className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Files</option>
            {data?.available_files.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          {/* Doc types */}
          <select
            value={selectedTypes[0] || ""}
            onChange={(e) => setSelectedTypes(e.target.value ? [e.target.value] : [])}
            className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Types</option>
            {data?.available_types.map((t) => (
              <option key={t} value={t}>
                {t.toUpperCase()}
              </option>
            ))}
          </select>
        </div>

        {/* Page / Worksheet secondary filters */}
        {((data?.available_pages && data.available_pages.length > 0) ||
          (data?.available_sheets && data.available_sheets.length > 0)) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {data?.available_pages && data.available_pages.length > 0 && (
              <select
                value={selectedPage}
                onChange={(e) => setSelectedPage(e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs outline-none"
              >
                <option value="">All PDF Pages</option>
                {data.available_pages.map((p) => (
                  <option key={p} value={String(p)}>
                    Page {p}
                  </option>
                ))}
              </select>
            )}
            {data?.available_sheets && data.available_sheets.length > 0 && (
              <select
                value={selectedSheet}
                onChange={(e) => setSelectedSheet(e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs outline-none"
              >
                <option value="">All Worksheets</option>
                {data.available_sheets.map((s) => (
                  <option key={s} value={s}>
                    Sheet: {s}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {/* Match count */}
        <div className="text-xs text-gray-500">
          Showing <strong>{data?.total_filtered || 0}</strong> of{" "}
          <strong>{data?.total_all || 0}</strong> chunk(s).
        </div>
      </div>

      {/* Main Chunk View */}
      {loading ? (
        <div className="py-16 text-center text-xs text-gray-400">Loading chunks…</div>
      ) : !data || data.chunks.length === 0 ? (
        <div className="p-8 text-center bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl">
          <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
            No matching chunks found.
          </p>
          <p className="text-xs text-gray-400 mt-1">Try clearing your search or filters.</p>
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm space-y-6">
          {/* Navigation Controls */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-gray-800">
            <button
              onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
              disabled={currentIndex === 0}
              className="w-full sm:w-auto px-4 py-2 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-40 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" /> Previous
            </button>

            {/* Slider & Position */}
            <div className="flex items-center gap-3 w-full sm:w-80">
              <input
                type="range"
                min="0"
                max={data.chunks.length - 1}
                value={currentIndex}
                onChange={(e) => setCurrentIndex(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
              <span className="text-xs font-mono font-bold whitespace-nowrap text-gray-700 dark:text-gray-300">
                {currentIndex + 1} / {data.chunks.length}
              </span>
            </div>

            <button
              onClick={() => setCurrentIndex((prev) => Math.min(data.chunks.length - 1, prev + 1))}
              disabled={currentIndex >= data.chunks.length - 1}
              className="w-full sm:w-auto px-4 py-2 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-40 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              Next <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Chunk details and text */}
          {currentChunk && (
            <div className="space-y-4">
              {/* Metadata chips */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 rounded-lg text-xs font-bold font-mono">
                  #{currentChunk.chunk_index} ({currentChunk.chunk_id})
                </span>
                <span className="px-2.5 py-1 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-lg text-xs font-medium">
                  {currentChunk.source_file}
                </span>
                <span className="px-2.5 py-1 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-lg text-xs font-medium">
                  {currentChunk.citation}
                </span>
                <span className="px-2.5 py-1 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 rounded-lg text-xs font-mono font-semibold">
                  {currentChunk.token_count} tokens
                </span>
              </div>

              {/* Overlap legend */}
              <div className="flex items-center gap-4 text-[11px] text-gray-500">
                <div className="flex items-center gap-1">
                  <span className="w-3 h-3 bg-amber-200 dark:bg-amber-800 rounded inline-block" />
                  <span>Overlap with previous chunk</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="w-3 h-3 bg-blue-200 dark:bg-blue-800 rounded inline-block" />
                  <span>Overlap with next chunk</span>
                </div>
              </div>

              {/* Rendered text */}
              <div className="p-6 bg-gray-50/70 dark:bg-gray-800/40 border border-gray-200 dark:border-gray-800 rounded-xl">
                {renderHighlightedText(currentChunk)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

