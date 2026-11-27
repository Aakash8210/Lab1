import React from "react";

export function ChartCard({ title, subtitle, action, children, className = "" }) {
  return (
    <section
      className={`rounded-xl border border-slate-200/80 dark:border-white/8 bg-white dark:bg-[#11141C] p-5 shadow-2xs transition-colors ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-white/6 pb-3">
        <div>
          <h3 className="text-[14px] font-medium tracking-tight text-slate-900 dark:text-[#EEF0F5]">
            {title}
          </h3>
          {subtitle && (
            <p className="mt-0.5 text-[12px] text-slate-500 dark:text-[#7A8296]">{subtitle}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}
