import React from "react";

export function KpiCard({ title, value, subtitle, icon: Icon, unit }) {
  return (
    <div className="rounded-xl border border-slate-200/80 dark:border-white/8 bg-white dark:bg-[#11141C] p-5 shadow-2xs transition-colors">
      <div className="flex items-center justify-between text-[12px] font-medium text-slate-500 dark:text-[#A3A9B8]">
        <span>{title}</span>
        {Icon && <Icon className="h-4 w-4 text-slate-400 dark:text-[#7A8296] stroke-[1.5]" />}
      </div>
      <div className="mt-2.5 flex items-baseline gap-1.5">
        <span className="text-[26px] sm:text-[28px] font-medium leading-none tracking-tight text-slate-900 dark:text-[#EEF0F5] font-mono tabular-nums">
          {value ?? "—"}
        </span>
        {unit && (
          <span className="text-[13px] font-medium text-slate-500 dark:text-[#7A8296]">
            {unit}
          </span>
        )}
      </div>
      {subtitle && (
        <p className="mt-2 text-[12px] text-slate-500 dark:text-[#7A8296] truncate">
          {subtitle}
        </p>
      )}
    </div>
  );
}
