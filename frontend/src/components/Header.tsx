"use client";

import React from "react";

interface HeaderProps {
  title: string;
  subtitle: string;
  icon?: string;
}

export function Header({ title, subtitle, icon }: HeaderProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-700 text-white p-6 shadow-md mb-6">
      <div className="relative z-10 flex items-start gap-4">
        {icon && (
          <span className="text-3xl sm:text-4xl select-none filter drop-shadow">
            {icon}
          </span>
        )}
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            {title}
          </h1>
          <p className="mt-1 text-indigo-100 text-sm sm:text-base font-normal max-w-3xl leading-relaxed">
            {subtitle}
          </p>
        </div>
      </div>
      <div className="absolute -right-8 -bottom-8 w-40 h-40 bg-white/5 rounded-full blur-2xl pointer-events-none" />
    </div>
  );
}

