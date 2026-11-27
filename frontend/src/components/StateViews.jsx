import React from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Inbox, X } from "lucide-react";

export function LoadingState({ message = "Loading data..." }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200/80 dark:border-white/8 bg-white dark:bg-[#11141C] p-12 text-center">
      <div className="h-5 w-5 rounded-full border-2 border-slate-300 dark:border-[#1A1E28] border-t-[#2563EB] animate-spin" />
      <p className="mt-3 text-[13px] text-slate-500 dark:text-[#A3A9B8]">{message}</p>
    </div>
  );
}

export function ErrorState({ title = "Data error", message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-rose-500/20 bg-rose-500/5 p-8 text-center">
      <AlertCircle className="h-6 w-6 text-[#EF4444]" />
      <h3 className="mt-2 text-[14px] font-medium text-slate-900 dark:text-[#EEF0F5]">{title}</h3>
      <p className="mt-1 max-w-md text-[12px] text-slate-600 dark:text-[#A3A9B8]">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-4 rounded-lg bg-[#2563EB] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-blue-600 transition-colors"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title = "No records found", message, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-white/10 p-10 text-center">
      <Inbox className="h-6 w-6 text-slate-400 dark:text-[#7A8296]" />
      <h3 className="mt-2 text-[13px] font-medium text-slate-700 dark:text-[#A3A9B8]">{title}</h3>
      {message && <p className="mt-0.5 text-[12px] text-slate-500 dark:text-[#7A8296]">{message}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function Toast({ toast, onClose }) {
  if (!toast) return null;
  const isError = toast.type === "error";

  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2.5 rounded-lg border border-slate-200/80 dark:border-white/10 bg-slate-900 dark:bg-[#1A1E28] px-3.5 py-2.5 text-[12px] text-white shadow-md">
      {isError ? (
        <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
      ) : (
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />
      )}
      <span className="font-medium text-slate-100">{toast.message}</span>
      <button
        onClick={onClose}
        className="ml-1 rounded p-0.5 text-slate-400 hover:text-white transition-colors"
        aria-label="Dismiss notification"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
