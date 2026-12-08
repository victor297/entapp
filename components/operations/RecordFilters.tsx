"use client";
import { useState } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { fieldClass } from "./Workspace";
import type { ApiRecord } from "@/lib/operations";
export interface Filters { search: string; status: string; serviceId: string; start: string; end: string }
export const emptyFilters: Filters = { search: "", status: "", serviceId: "", start: "", end: "" };
export default function RecordFilters({ filters, onChange, rows, statuses = [], listing = true, compactOnMobile = false }: { filters: Filters; onChange: (next: Filters) => void; rows: ApiRecord[]; statuses?: string[]; listing?: boolean; compactOnMobile?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const listings = [...new Map(rows.filter(row => row.serviceId).map(row => [row.serviceId, row.serviceName || row.serviceId])).entries()];
  const activeFilterCount = [filters.status, filters.serviceId, filters.start, filters.end].filter(Boolean).length;
  function update(key: keyof Filters, value: string) { onChange({ ...filters, [key]: value }); }
  return <form onSubmit={event => event.preventDefault()} className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
    <label className="text-sm">Search<input type="search" className={fieldClass} value={filters.search} onChange={e => update("search", e.target.value)} /></label>
    {compactOnMobile && <button type="button" aria-expanded={expanded} aria-controls="record-extra-filters" onClick={() => setExpanded(value => !value)} className="flex min-h-11 items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 sm:hidden"><span className="inline-flex items-center gap-2"><SlidersHorizontal size={16} />More filters{activeFilterCount > 0 && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-800">{activeFilterCount} active</span>}</span><ChevronDown size={17} className={`transition-transform ${expanded ? "rotate-180" : ""}`} /></button>}
    <div id="record-extra-filters" className={`${compactOnMobile && !expanded ? "hidden" : "grid"} grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 ${compactOnMobile ? "sm:contents" : "sm:contents"}`}>
      <label className="text-sm">Status<select className={fieldClass} value={filters.status} onChange={e => update("status", e.target.value)}><option value="">All statuses</option>{statuses.map(status => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select></label>
      {listing && <label className="text-sm">Listing<select className={fieldClass} value={filters.serviceId} onChange={e => update("serviceId", e.target.value)}><option value="">All listings</option>{listings.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>}
      <label className="text-sm">Created from<input type="date" className={fieldClass} value={filters.start} onChange={e => update("start", e.target.value)} max={filters.end || undefined} /></label>
      <label className="text-sm">Created through<input type="date" className={fieldClass} value={filters.end} onChange={e => update("end", e.target.value)} min={filters.start || undefined} /></label>
    </div>
  </form>;
}
