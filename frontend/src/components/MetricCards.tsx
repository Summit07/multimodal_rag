"use client";

import React from "react";

export interface MetricCardItem {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
}

interface MetricCardsProps {
  items: MetricCardItem[];
}

export function MetricCards({ items }: MetricCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
      {items.map((item, idx) => (
        <div
          key={idx}
          className="bg-white dark:bg-gray-800/90 border border-gray-200 dark:border-gray-700/80 rounded-xl p-4 shadow-sm hover:shadow transition-shadow flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              {item.label}
            </span>
            {item.icon && <div className="text-gray-400">{item.icon}</div>}
          </div>
          <div className="text-2xl font-bold text-gray-900 dark:text-white my-1">
            {item.value}
          </div>
          {item.hint && (
            <div className="text-xs text-gray-500 dark:text-gray-400 truncate">
              {item.hint}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

