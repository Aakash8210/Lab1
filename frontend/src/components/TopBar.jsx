import React from "react";
import { Calendar, ChevronRight, Menu, Moon, RefreshCw, Sun } from "lucide-react";
import { useTheme } from "../context/ThemeContext";

export function TopBar({ group, title, subtitle, onMenuClick, onRefresh, refreshing }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-20 h-14 border-b border-slate-200/80 dark:border-white/8 bg-white/90 dark:bg-[#0B0D14]/90 px-4 backdrop-blur-md sm:px-6 transition-colors">
      <div className="flex h-full items-center justify-between gap-4">
        {/* Left: Breadcrumb & Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onMenuClick}
            className="rounded-lg border border-slate-200 dark:border-white/10 p-1.5 text-slate-600 dark:text-[#A3A9B8] hover:bg-slate-100 dark:hover:bg-[#1A1E28] lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#7A8296]">
              <span>Bengaluru</span>
              <ChevronRight className="h-3 w-3 text-slate-400 dark:text-[#7A8296]" />
              <span className="capitalize">{group?.toLowerCase()}</span>
              <ChevronRight className="h-3 w-3 text-slate-400 dark:text-[#7A8296]" />
              <span className="text-slate-800 dark:text-[#EEF0F5] font-medium truncate">{title}</span>
            </div>
            <div className="flex items-baseline gap-2">
              <h1 className="text-[17px] font-medium tracking-tight text-slate-900 dark:text-[#EEF0F5] truncate">
                {title}
              </h1>
              {subtitle && (
                <span className="hidden text-[12px] text-slate-500 dark:text-[#7A8296] xl:inline truncate">
                  — {subtitle}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Signature badge, Date & Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Signature geographic coordinate badge */}
          <div className="hidden items-center rounded-md border border-slate-200/80 dark:border-white/8 bg-slate-100/70 dark:bg-[#11141C] px-2 py-1 text-[11px] font-mono text-slate-600 dark:text-[#A3A9B8] lg:flex">
            12.917°N 77.623°E · BLR-60
          </div>

          {/* Dataset date window indicator */}
          <div className="hidden items-center gap-1.5 rounded-md border border-slate-200/80 dark:border-white/8 bg-slate-100/70 dark:bg-[#11141C] px-2.5 py-1 text-[11px] font-mono text-slate-600 dark:text-[#A3A9B8] sm:flex">
            <Calendar className="h-3.5 w-3.5 text-slate-400 dark:text-[#7A8296]" />
            <span>Jan 5 – Feb 1, 2026</span>
          </div>

          {/* Refresh action */}
          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={refreshing}
              title="Refresh data"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141C] px-2.5 py-1 text-[12px] font-medium text-slate-700 dark:text-[#A3A9B8] hover:bg-slate-50 dark:hover:bg-[#1A1E28] disabled:opacity-50 transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          )}

          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            className="flex items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11141C] p-1.5 text-slate-600 dark:text-[#A3A9B8] hover:bg-slate-50 dark:hover:bg-[#1A1E28] transition-colors"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-slate-600" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
