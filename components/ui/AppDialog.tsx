"use client";

import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";

type AppDialogProps = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "info" | "danger";
  onConfirm: () => void;
  onClose: () => void;
  busy?: boolean;
};

export default function AppDialog({
  open,
  title,
  message,
  confirmLabel = "Continue",
  cancelLabel,
  tone = "info",
  onConfirm,
  onClose,
  busy = false,
}: AppDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onClose]);

  if (!open || typeof document === "undefined") return null;

  const Icon = tone === "danger" ? AlertTriangle : cancelLabel ? Info : CheckCircle2;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <section
        aria-labelledby="app-dialog-title"
        aria-describedby="app-dialog-message"
        aria-modal="true"
        role="dialog"
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/25"
      >
        <div className="flex items-start gap-4 p-6 sm:p-7">
          <div className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone === "danger" ? "bg-rose-50 text-rose-700" : "bg-blue-50 text-blue-700"}`}>
            <Icon aria-hidden="true" size={22} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <h2 id="app-dialog-title" className="text-lg font-semibold tracking-tight text-slate-950">{title}</h2>
              <button type="button" onClick={onClose} disabled={busy} aria-label="Close dialog" className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50">
                <X size={19} />
              </button>
            </div>
            <p id="app-dialog-message" className="mt-2 text-sm leading-6 text-slate-600">{message}</p>
          </div>
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/80 px-6 py-4 sm:flex-row sm:justify-end sm:px-7">
          {cancelLabel && <button type="button" onClick={onClose} disabled={busy} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50">{cancelLabel}</button>}
          <button type="button" autoFocus onClick={onConfirm} disabled={busy} className={`inline-flex min-h-11 items-center justify-center rounded-xl px-5 text-sm font-semibold text-white shadow-sm transition disabled:cursor-wait disabled:opacity-60 ${tone === "danger" ? "bg-rose-700 hover:bg-rose-800" : "bg-blue-700 hover:bg-blue-800"}`}>
            {busy ? "Please wait…" : confirmLabel}
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
