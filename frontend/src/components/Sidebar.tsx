"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  UploadCloud,
  Layers,
  Puzzle,
  Binary,
  Database,
  MessageSquare,
  Search,
  Settings,
  CheckCircle,
  AlertTriangle,
  Menu,
  X,
} from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";
import { api, StatusData } from "@/lib/api";

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: Home },
  { href: "/upload", label: "Upload Documents", icon: UploadCloud },
  { href: "/pipeline", label: "Indexing Pipeline", icon: Layers },
  { href: "/chunks", label: "Chunk Explorer", icon: Puzzle },
  { href: "/embeddings", label: "Embedding Explorer", icon: Binary },
  { href: "/database", label: "ChromaDB Explorer", icon: Database },
  { href: "/chat", label: "Ask Your Documents", icon: MessageSquare },
  { href: "/retrieval", label: "Search & Retrieval", icon: Search },
  { href: "/settings", label: "System Settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const [status, setStatus] = useState<StatusData | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const fetchStatus = () => {
      api.getStatus()
        .then((data) => setStatus(data))
        .catch(() => {});
    };
    fetchStatus();
    const timer = setInterval(fetchStatus, 8000);
    return () => clearInterval(timer);
  }, []);

  return (
    <>
      {/* Mobile menu button */}
      <div className="lg:hidden fixed top-3 left-4 z-50 flex items-center gap-2">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="p-2 bg-white dark:bg-gray-800 rounded-xl shadow-md border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200"
          aria-label="Toggle navigation"
        >
          {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 w-72 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 flex flex-col justify-between transition-transform duration-200 ease-in-out ${
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="p-5 flex-1 overflow-y-auto">
          {/* Header branding */}
          <div className="flex items-center justify-between pb-4 border-b border-gray-100 dark:border-gray-800 mb-4">
            <div>
              <div className="flex items-center gap-2 font-bold text-lg text-gray-900 dark:text-white">          
                <span>Multimodal RAG</span>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                Smart Document RAG Assistant
              </p>
            </div>
            <ThemeToggle />
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-indigo-600 text-white shadow-sm shadow-indigo-200 dark:shadow-none"
                      : "text-gray-700 hover:text-indigo-600 dark:text-gray-300 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800/60"
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? "text-white" : "text-gray-400"}`} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Status footer */}
        <div className="p-4 bg-gray-50 dark:bg-gray-950/50 border-t border-gray-200 dark:border-gray-800 text-xs text-gray-500 dark:text-gray-400 space-y-2">
          {status?.openai_ready ? (
            <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium bg-emerald-50 dark:bg-emerald-950/50 px-2 py-1 rounded-lg">
              <CheckCircle className="w-3.5 h-3.5" />
              <span>OpenAI configured</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-medium bg-amber-50 dark:bg-amber-950/50 px-2 py-1 rounded-lg">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>OpenAI API key missing</span>
            </div>
          )}

          <div className="space-y-1 pt-1 font-mono text-[11px]">
            <div className="flex justify-between">
              <span>ChromaDB records:</span>
              <span className="font-semibold text-gray-700 dark:text-gray-300">
                {status ? status.records_count.toLocaleString() : "..."}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Embedding:</span>
              <span className="text-gray-700 dark:text-gray-300 truncate max-w-[120px]" title={status?.embedding_model}>
                {status?.embedding_model || "..."}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Chat model:</span>
              <span className="text-gray-700 dark:text-gray-300 truncate max-w-[120px]" title={status?.chat_model}>
                {status?.chat_model || "..."}
              </span>
            </div>
            <div className="flex justify-between text-[10px] text-gray-400">
              <span>Chunk:</span>
              <span>
                {status?.chunk_size} tok / {status?.chunk_overlap} ovlp
              </span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

