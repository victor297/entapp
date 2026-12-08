"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useOperationListQuery, useOperationMutationMutation } from "@/redux/services/operationsApi";
import ListingSubscriptionStatus from "@/components/providers/ListingSubscriptionStatus";
import { money } from "@/lib/operations";
import { Workspace, Message, ApiError, Pager, fieldClass, buttonClass } from "./Workspace";
import { Building2, CalendarDays, Copy, ExternalLink, MapPin, Pencil, Search, Trash2, Users, X } from "lucide-react";

type Listing = Record<string, any> & { id: string };

export default function ListingsPage({ role, kind }: { role: "admin" | "provider"; kind: "eventcenter" | "catering" }) {
  const { userId, user } = useCurrentUser();
  const ready = Boolean(user && userId && user.userType === (role === "admin" ? "ADMIN" : "SERVICE_PROVIDER"));
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState("");
  const [deleting, setDeleting] = useState<Listing | null>(null);
  const [mutate, mutation] = useOperationMutationMutation();
  const result = useOperationListQuery(
    { resource: kind === "eventcenter" ? "/event-centers" : "/catering", params: role === "provider" ? { serviceProvider: userId } : {} },
    { skip: !ready, refetchOnMountOrArgChange: true },
  );
  const rows = useMemo(() => (result.data || []).filter(row =>
    (role === "admin" || row.serviceProviderId === userId) &&
    [row.name, row.city, row.description].join(" ").toLowerCase().includes(search.toLowerCase()) &&
    (status === "ALL" || String(row.status || "").toUpperCase() === status)
  ), [result.data, role, userId, search, status]);
  const base = role === "admin" ? `/admin/listings/${kind}` : kind === "eventcenter" ? "/eventServiceManagement" : "/cateringServiceManagement";
  const add = role === "admin" ? `${base}/new` : `${base}/${kind === "eventcenter" ? "add-event-center" : "add-catering-services"}`;
  const publicBase = kind === "eventcenter" ? "/event-center" : "/cateringServices";

  async function copyUrl(id: string) {
    const url = `${window.location.origin}${publicBase}/${encodeURIComponent(id)}`;
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Public listing link copied.");
    } catch {
      setNotice("Could not copy the link. Open the public listing and copy its address.");
    }
    window.setTimeout(() => setNotice(""), 3500);
  }

  async function confirmDelete() {
    if (!deleting) return;
    try {
      await mutate({ url: `${kind === "eventcenter" ? "/event-centers" : "/catering"}/${encodeURIComponent(deleting.id)}`, method: "DELETE" }).unwrap();
      setNotice(`${deleting.name || "Listing"} was removed.`);
      setDeleting(null);
      await result.refetch();
      window.setTimeout(() => setNotice(""), 3500);
    } catch {
      setNotice("The listing could not be removed. Please try again.");
      window.setTimeout(() => setNotice(""), 4500);
    }
  }

  return <Workspace role={role} title={kind === "eventcenter" ? "Event centers" : "Catering services"}>
    <section className="mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end sm:p-5">
      <div><p className="text-sm font-semibold text-slate-900">Your listings</p><p className="mt-1 text-sm text-slate-500">Manage public details, availability, and visibility.</p></div>
      <Link className={`${buttonClass} w-full gap-2 sm:w-auto`} href={add}><Building2 size={16} /> Add {kind === "eventcenter" ? "event center" : "catering service"}</Link>
    </section>

    <div className="mb-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_190px]">
      <label className="relative block"><span className="sr-only">Search listings</span><Search size={17} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input className={`${fieldClass} pl-10`} type="search" placeholder="Search by name, city, or description" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} /></label>
      <label className="text-xs font-medium text-slate-600">Status<select className={`${fieldClass} mt-1`} value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}><option value="ALL">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></label>
    </div>
    {notice && <div role="status" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900"><span>{notice}</span><button aria-label="Dismiss notification" onClick={() => setNotice("")} className="rounded-md p-1 hover:bg-blue-100"><X size={16} /></button></div>}
    {result.isFetching && <Message>Loading listings…</Message>}{result.error && <ApiError error={result.error} retry={result.refetch} />}
    {!result.isFetching && !result.error && rows.length > 0 && <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">{rows.slice((page - 1) * 12, page * 12).map(row => <ListingCard key={row.id} row={row} kind={kind} role={role} base={base} publicBase={publicBase} onCopy={copyUrl} onDelete={() => setDeleting(row)} />)}</div>}
    {!result.isFetching && !result.error && !rows.length && <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-700"><Building2 size={22} /></span><h2 className="mt-4 text-base font-semibold text-slate-900">{search || status !== "ALL" ? "No matching listings" : "No listings yet"}</h2><p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">{search || status !== "ALL" ? "Try changing your search or status filter." : "Create your first listing to start showing up in the marketplace."}</p>{!search && status === "ALL" && <Link href={add} className={`${buttonClass} mt-5`}>Create listing</Link>}</div>}
    {rows.length > 0 && <Pager page={page} count={rows.length} onChange={setPage} />}

    {deleting && <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/55 p-4" onMouseDown={event => { if (event.target === event.currentTarget && !mutation.isLoading) setDeleting(null); }}><section role="alertdialog" aria-modal="true" aria-labelledby="delete-listing-title" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6"><div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-red-50 text-red-600"><Trash2 size={19} /></span><div><h2 id="delete-listing-title" className="text-lg font-semibold text-slate-950">Remove this listing?</h2><p className="mt-2 text-sm leading-6 text-slate-600"><strong>{deleting.name || "This listing"}</strong> will no longer appear in the public catalogue. Existing bookings are governed by the platform’s booking rules and are not cancelled by this action.</p></div></div>{mutation.isError && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">The listing could not be removed. Please try again.</p>}<div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" disabled={mutation.isLoading} onClick={() => setDeleting(null)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Keep listing</button><button type="button" disabled={mutation.isLoading} onClick={confirmDelete} className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60">{mutation.isLoading ? "Removing…" : "Remove listing"}</button></div></section></div>}
  </Workspace>;
}

function ListingCard({ row, kind, role, base, publicBase, onCopy, onDelete }: { row: Listing; kind: "eventcenter" | "catering"; role: "admin" | "provider"; base: string; publicBase: string; onCopy: (id: string) => void; onDelete: () => void }) {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const editHref = role === "admin" ? `${base}/${row.id}` : `${base}/${kind === "eventcenter" ? "edit-event-center" : "edit-catering"}?id=${encodeURIComponent(row.id)}`;
  const publicHref = `${publicBase}/${encodeURIComponent(row.id)}`;
  const image = Array.isArray(row.images) ? row.images.find((value: unknown) => typeof value === "string" && value.length) : undefined;
  const isActive = String(row.status || "").toUpperCase() === "ACTIVE";
  return <article className="group min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_28px_rgba(15,35,65,.045)] transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg">
    <div className="relative h-44 bg-gradient-to-br from-slate-100 via-blue-50 to-slate-200">{image ? <img src={image} alt={row.name ? `${row.name} cover` : "Listing cover"} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-blue-300"><Building2 size={40} strokeWidth={1.3} /></div>}<span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-semibold ${isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}><span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle ${isActive ? "bg-emerald-500" : "bg-slate-400"}`} />{row.status || "Status unavailable"}</span></div>
    <div className="p-4 sm:p-5"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="line-clamp-2 text-base font-semibold leading-6 text-slate-950">{row.name || row.tagLine || "Untitled listing"}</h2><p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500"><MapPin size={14} className="shrink-0" /> <span className="truncate">{[row.city, row.locationName].filter(Boolean).join(", ") || "Location not provided"}</span></p></div><span className="shrink-0 text-sm font-semibold text-slate-800">{money(row.pricingPerSlot ?? row.startPrice)}</span></div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">{row.sittingCapacity != null && <span className="inline-flex items-center gap-1.5"><Users size={14} /> {row.sittingCapacity} guests</span>}{row.updatedAt && <span className="inline-flex items-center gap-1.5"><CalendarDays size={14} /> Updated {new Date(row.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>}</div>
      <ListingSubscriptionStatus status={row.subscriptionStatus} expiry={row.subscriptionExpiry} />
      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3"><div className="mb-2 flex items-center justify-between gap-3"><span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Public listing URL</span><Link href={publicHref} target="_blank" rel="noreferrer" aria-label={`Open ${row.name || "listing"} public page`} className="rounded-md p-1.5 text-blue-700 hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-blue-600"><ExternalLink size={15} /></Link></div><div className="flex min-w-0 items-center gap-2"><Link href={publicHref} target="_blank" rel="noreferrer" title={`${origin}${publicHref}`} className="min-w-0 flex-1 truncate text-xs text-slate-600 hover:text-blue-700">{origin ? `${origin}${publicHref}` : publicHref}</Link><button type="button" onClick={() => onCopy(row.id)} aria-label="Copy public listing URL" className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:border-blue-200 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600"><Copy size={13} /> Copy</button></div></div>
      <div className="mt-4 flex items-center gap-2"><Link href={editHref} className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-[#0b2447] px-3 text-sm font-semibold text-white hover:bg-[#123665] focus-visible:outline-2 focus-visible:outline-blue-600"><Pencil size={15} /> Edit listing</Link><Link href={publicHref} target="_blank" rel="noreferrer" aria-label="Open public listing" className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-slate-600 hover:border-blue-200 hover:text-blue-700"><ExternalLink size={16} /></Link>{role === "provider" && <Link href={`/provider/availability?serviceId=${encodeURIComponent(row.id)}&serviceType=${kind === "eventcenter" ? "EVENTCENTER" : "CATERING"}`} className="hidden h-10 items-center rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:border-blue-200 hover:text-blue-700 sm:inline-flex">Availability</Link>}<button type="button" onClick={onDelete} aria-label={`Remove ${row.name || "listing"}`} className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-red-600"><Trash2 size={16} /></button></div>
    </div>
  </article>;
}
