"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  MessageSquare,
  Send,
  Sliders,
  Trash2,
  Sparkles,
  BookOpen,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  Layers,
} from "lucide-react";
import { Header } from "@/components/Header";
import { api, ChatResponse, StatusData } from "@/lib/api";

const EXAMPLES = [
  "What is the difference between chunking and embeddings?",
  "What is the duration of the Python Full Stack course?",
  "Which courses are listed in the Excel file?",
  "What does the training policy say about project assessment?",
  "Summarize the PDF's explanation of the indexing pipeline.",
  "Compare the courses based on duration and fee.",
];

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  response?: ChatResponse;
}

export default function ChatPage() {
  const [status, setStatus] = useState<StatusData | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);

  // Retrieval settings
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [topK, setTopK] = useState<number>(5);
  const [useThreshold, setUseThreshold] = useState<boolean>(false);
  const [minSimilarity, setMinSimilarity] = useState<number>(0.3);

  const [expandedChunkMap, setExpandedChunkMap] = useState<Record<string, boolean>>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.getStatus()
      .then((s) => {
        setStatus(s);
        if (s.top_k) setTopK(s.top_k);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const toggleChunkExpand = (key: string) => {
    setExpandedChunkMap((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSendMessage = async (textToSend?: string) => {
    const q = (textToSend || input).trim();
    if (!q || loading) return;

    const userMsgId = `user_${Date.now()}`;
    const userMsg: ChatMessage = {
      id: userMsgId,
      role: "user",
      content: q,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await api.askChat({
        question: q,
        top_k: topK,
        min_similarity: useThreshold ? minSimilarity : null,
      });

      const assistantMsg: ChatMessage = {
        id: `assistant_${Date.now()}`,
        role: "assistant",
        content: res.answer,
        response: res,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      const errorMsg: ChatMessage = {
        id: `assistant_${Date.now()}`,
        role: "assistant",
        content: `⚠️ Failed to get answer: ${err.message}`,
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <Header
        title="Ask Your Documents"
        subtitle="Questions are answered only from your indexed documents, with citations."
        icon="💬"
      />

      {/* OpenAI readiness check */}
      {status && !status.openai_ready && (
        <div className="mb-6 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
          <span>
            OpenAI API key is missing. Please add <code>OPENAI_API_KEY</code> in <code>.env</code> to enable document question answering.
          </span>
        </div>
      )}

      {/* Empty knowledge base banner */}
      {status && status.records_count === 0 && (
        <div className="mb-6 p-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200 text-xs flex items-center justify-between">
          <span>No documents are indexed yet in ChromaDB.</span>
          <Link href="/upload" className="font-semibold underline">
            Upload Documents →
          </Link>
        </div>
      )}

      {/* Settings & controls drawer */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 shadow-sm mb-6">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="flex items-center gap-2 text-xs font-bold text-gray-700 dark:text-gray-300"
          >
            <Sliders className="w-4 h-4 text-indigo-500" />
            <span>Retrieval Settings</span>
            <span className="text-[11px] text-gray-400 font-normal">
              (K={topK}, threshold={useThreshold ? minSimilarity : "off"})
            </span>
          </button>

          <button
            onClick={() => setMessages([])}
            disabled={messages.length === 0}
            className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-rose-500 disabled:opacity-30 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear History</span>
          </button>
        </div>

        {showSettings && (
          <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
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
                Drop chunks whose cosine similarity is below minimum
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
        )}
      </div>

      {/* Suggested Questions */}
      {messages.length === 0 && (
        <div className="mb-6 space-y-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-400 block">
            Example Questions:
          </span>
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((ex, idx) => (
              <button
                key={idx}
                onClick={() => handleSendMessage(ex)}
                disabled={!status?.openai_ready || status?.records_count === 0}
                className="text-left px-3 py-2 bg-white dark:bg-gray-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-gray-200 dark:border-gray-700 hover:border-indigo-300 dark:hover:border-indigo-800 rounded-xl text-xs text-gray-700 dark:text-gray-300 transition-colors shadow-2xs"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Chat Messages Log */}
      <div className="space-y-4 mb-6">
        {messages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}
            >
              {!isUser && (
                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 text-sm font-bold shadow-sm">
                  AI
                </div>
              )}

              <div
                className={`max-w-3xl rounded-2xl p-4 sm:p-5 shadow-xs ${
                  isUser
                    ? "bg-indigo-600 text-white rounded-br-none"
                    : "bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-bl-none text-gray-900 dark:text-gray-100"
                }`}
              >
                {/* Answer text */}
                <div className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">
                  {msg.content}
                </div>

                {/* Citations & Sources (Assistant Only) */}
                {msg.response && (
                  <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800 space-y-3">
                    {msg.response.citations && msg.response.citations.length > 0 ? (
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-gray-700 dark:text-gray-300 mb-2">
                          <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
                          <span>Sources & Citations:</span>
                        </div>
                        <div className="space-y-2">
                          {msg.response.citations.map((c, cIdx) => {
                            const isChunkOpen = expandedChunkMap[`${msg.id}_cite_${cIdx}`];
                            return (
                              <div
                                key={cIdx}
                                className="border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden bg-gray-50/50 dark:bg-gray-800/40 text-xs"
                              >
                                <button
                                  onClick={() => toggleChunkExpand(`${msg.id}_cite_${cIdx}`)}
                                  className="w-full p-2.5 flex items-center justify-between text-left hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                                >
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-indigo-600 dark:text-indigo-400 font-mono">
                                      [{c.label}]
                                    </span>
                                    <span className="font-semibold text-gray-800 dark:text-gray-200 truncate max-w-sm">
                                      {c.citation}
                                    </span>
                                    {c.similarity !== undefined && c.similarity !== null && (
                                      <span className="text-[10px] bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 px-1.5 py-0.5 rounded-full font-mono">
                                        {(c.similarity * 100).toFixed(0)}% sim
                                      </span>
                                    )}
                                  </div>
                                  {isChunkOpen ? <ChevronUp className="w-3.5 h-3.5 text-gray-400" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-400" />}
                                </button>
                                {isChunkOpen && (
                                  <div className="p-3 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 font-mono text-[11px] text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
                                    {c.text}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : msg.response.grounded === false ? (
                      <div className="text-[11px] text-gray-400 italic">
                        No citations: the retrieved chunks did not contain the answer.
                      </div>
                    ) : null}

                    {/* Diagnostics if any */}
                    {msg.response.diagnostics && msg.response.diagnostics.length > 0 && (
                      <div className="space-y-1">
                        {msg.response.diagnostics.map((d, dIdx) => (
                          <div
                            key={dIdx}
                            className="p-2 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-[11px] rounded-lg"
                          >
                            ⚠️ {d}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {isUser && (
                <div className="w-8 h-8 rounded-xl bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 flex items-center justify-center shrink-0 text-xs font-bold">
                  You
                </div>
              )}
            </div>
          );
        })}

        {loading && (
          <div className="flex gap-3 items-center text-xs text-gray-500 animate-pulse">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-sm font-bold">
              AI
            </div>
            <div className="p-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl rounded-bl-none shadow-xs">
              Searching your documents and formulating answer…
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Chat Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendMessage();
        }}
        className="sticky bottom-4 z-20"
      >
        <div className="flex items-center gap-2 p-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-lg">
          <input
            type="text"
            placeholder="Ask a question about your documents…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading || !status?.openai_ready}
            className="flex-1 px-4 py-2 bg-transparent text-xs sm:text-sm outline-none text-gray-900 dark:text-white"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading || !status?.openai_ready}
            className="p-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl transition-colors shadow-sm"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>

      {/* Privacy note */}
      <div className="mt-6 flex items-center gap-2 p-3 text-xs text-gray-500 dark:text-gray-400 bg-gray-100/70 dark:bg-gray-900/40 rounded-xl border border-gray-200 dark:border-gray-800">
        <ShieldCheck className="w-4 h-4 text-indigo-500 shrink-0" />
        <span>
          <strong>Privacy Note:</strong> Your questions and retrieved chunks are sent to OpenAI for generating grounded answers.
        </span>
      </div>
    </div>
  );
}

