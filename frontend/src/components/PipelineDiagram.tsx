"use client";

import React from "react";
import { ArrowRight, CheckCircle2, XCircle, Clock, SkipForward, RefreshCw } from "lucide-react";
import { StageResult } from "@/lib/api";

const DEFAULT_STAGES = [
  { key: "upload", name: "1. Upload", desc: "Validate type, size & hash" },
  { key: "extract", name: "2. Extract", desc: "Read text & section metadata" },
  { key: "clean", name: "3. Clean", desc: "Normalise text & whitespace" },
  { key: "chunk", name: "4. Chunk", desc: "Split with overlap & token limits" },
  { key: "embed", name: "5. Embed", desc: "OpenAI embeddings vectors" },
  { key: "store", name: "6. Store", desc: "Save in ChromaDB persistent collection" },
];

interface PipelineDiagramProps {
  stages?: StageResult[];
}

export function PipelineDiagram({ stages }: PipelineDiagramProps) {
  const stageMap = (stages || []).reduce((acc, s) => {
    acc[s.key] = s;
    return acc;
  }, {} as Record<string, StageResult>);

  const getStatusIcon = (status?: string) => {
    switch (status) {
      case "done":
        return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
      case "failed":
        return <XCircle className="w-4 h-4 text-rose-500" />;
      case "running":
        return <RefreshCw className="w-4 h-4 text-indigo-500 animate-spin" />;
      case "skipped":
        return <SkipForward className="w-4 h-4 text-gray-400" />;
      default:
        return <Clock className="w-4 h-4 text-gray-400 dark:text-gray-500" />;
    }
  };

  const getCardStyle = (status?: string) => {
    switch (status) {
      case "done":
        return "border-emerald-500/50 bg-emerald-50/70 dark:bg-emerald-950/20 dark:border-emerald-800";
      case "failed":
        return "border-rose-500/50 bg-rose-50/70 dark:bg-rose-950/20 dark:border-rose-800";
      case "running":
        return "border-indigo-500/60 bg-indigo-50/70 dark:bg-indigo-950/20 dark:border-indigo-800";
      case "skipped":
        return "border-gray-300 bg-gray-50/50 dark:bg-gray-800/40 dark:border-gray-700 opacity-70";
      default:
        return "border-dashed border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800/60";
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 my-4">
      {DEFAULT_STAGES.map((s, idx) => {
        const stageData = stageMap[s.key];
        const status = stageData?.status || "pending";
        const count = stageData?.count;
        const output = stageData?.output;

        return (
          <React.Fragment key={s.key}>
            <div
              className={`flex-1 min-w-[150px] p-3 rounded-xl border-2 transition-all shadow-sm ${getCardStyle(
                status
              )}`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-xs sm:text-sm text-gray-900 dark:text-gray-100">
                  {stageData?.name || s.name}
                </span>
                {getStatusIcon(status)}
              </div>
              <div className="text-[11px] text-gray-500 dark:text-gray-400 leading-tight mb-1">
                {s.desc}
              </div>
              {count !== undefined && count !== null && (
                <div className="text-lg font-bold text-indigo-600 dark:text-indigo-400">
                  {count.toLocaleString()}
                </div>
              )}
              {output && (
                <div className="text-[10px] text-gray-600 dark:text-gray-300 truncate font-mono mt-0.5">
                  {output}
                </div>
              )}
            </div>
            {idx < DEFAULT_STAGES.length - 1 && (
              <ArrowRight className="hidden lg:block w-4 h-4 text-gray-400 dark:text-gray-600 flex-shrink-0" />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

