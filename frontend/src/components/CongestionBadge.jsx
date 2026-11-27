import React from "react";

export const CONGESTION_COLORS = {
  Low: {
    bg: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
    dot: "bg-[#10B981]",
    hex: "#10B981",
  },
  Moderate: {
    bg: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
    dot: "bg-[#F59E0B]",
    hex: "#F59E0B",
  },
  High: {
    bg: "bg-orange-500/10 text-orange-700 dark:text-orange-400 border-orange-500/20",
    dot: "bg-[#F97316]",
    hex: "#F97316",
  },
  Severe: {
    bg: "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20",
    dot: "bg-[#EF4444]",
    hex: "#EF4444",
  },
};

export function CongestionBadge({ level, size = "sm" }) {
  const style = CONGESTION_COLORS[level] || CONGESTION_COLORS.Moderate;
  const pad = size === "lg" ? "px-2.5 py-1 text-xs" : "px-2 py-0.5 text-[11px]";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border font-medium whitespace-nowrap ${style.bg} ${pad}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      <span>{level}</span>
    </span>
  );
}
