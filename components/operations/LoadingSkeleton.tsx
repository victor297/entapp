import type { ReactNode } from "react";

export function SkeletonBlock({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`block animate-pulse rounded-lg bg-slate-200/80 ${className}`} />;
}

export function CardGridSkeleton({ count = 3 }: { count?: number }) {
  return <div role="status" aria-label="Loading content" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
    {Array.from({ length: count }, (_, index) => <div key={index} className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <SkeletonBlock className="mb-5 h-32 w-full rounded-xl" /><SkeletonBlock className="mb-3 h-5 w-3/5" /><SkeletonBlock className="mb-2 h-4 w-2/5" /><SkeletonBlock className="mb-5 h-4 w-4/5" /><div className="flex gap-3"><SkeletonBlock className="h-9 w-24" /><SkeletonBlock className="h-9 w-24" /></div>
    </div>)}
  </div>;
}

export function TableSkeleton({ rows = 5, columns = 5 }: { rows?: number; columns?: number }) {
  return <div role="status" aria-label="Loading table" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    <div className="flex gap-4 border-b border-slate-100 bg-slate-50 px-5 py-4">{Array.from({ length: columns }, (_, index) => <SkeletonBlock key={index} className="h-3 flex-1" />)}</div>
    {Array.from({ length: rows }, (_, row) => <div key={row} className="flex gap-4 border-b border-slate-100 px-5 py-5 last:border-0">{Array.from({ length: columns }, (_, column) => <SkeletonBlock key={column} className={`h-4 flex-1 ${column === 0 ? "max-w-40" : ""}`} />)}</div>)}
  </div>;
}

export function PageSkeleton({ children }: { children?: ReactNode }) {
  return <div role="status" aria-label="Loading page" className="mx-auto max-w-[1440px] animate-pulse p-4 sm:p-6 lg:p-7"><SkeletonBlock className="mb-3 h-3 w-32" /><SkeletonBlock className="mb-7 h-9 w-56" />{children ?? <CardGridSkeleton />}</div>;
}

export function InlineLoader({ label = "Loading" }: { label?: string }) {
  return <span role="status" aria-label={label} className="inline-flex items-center gap-2 text-sm text-slate-500"><span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-200 border-t-blue-600" />{label}</span>;
}
