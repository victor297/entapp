"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, CalendarDays, FileText, MapPin, Users } from "lucide-react";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useOperationListQuery, useOperationRecordQuery } from "@/redux/services/operationsApi";
import { filterOwnedQuotes, formatQuoteBudget, parseQuoteDetails, parseQuoteRequestNotes, quoteStatus } from "@/lib/quote-details";
import { filterRecords, money } from "@/lib/operations";
import { Workspace, Message, ApiError, Pager, buttonClass } from "./Workspace";
import RecordFilters, { emptyFilters } from "./RecordFilters";
import { CardGridSkeleton, PageSkeleton } from "./LoadingSkeleton";

function quoteTone(status: unknown) {
  const key = String(status || "").toUpperCase();
  if (["PAID", "COMPLETED", "ACCEPTED"].includes(key)) return "bg-emerald-50 text-emerald-700";
  if (["CANCELED", "CANCELLED", "REJECTED", "FAILED"].includes(key)) return "bg-red-50 text-red-700";
  if (["OVERDUE"].includes(key)) return "bg-amber-50 text-amber-700";
  return "bg-blue-50 text-blue-700";
}

export default function QuotesPage({ role }: { role: "customer" | "provider" | "auto" }) {
  const { user, userId } = useCurrentUser();
  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const activeRole = role === "auto" ? user?.userType === "SERVICE_PROVIDER" ? "provider" : user?.userType === "CUSTOMER" ? "customer" : null : role;
  const providerId = user?.serviceProvider?.id || userId;
  const result = useOperationListQuery({ resource: "/requestQuote", params: activeRole === "provider" ? { serviceProvider: providerId } : { customerId: userId } }, { skip: !activeRole || !(activeRole === "provider" ? providerId : userId) });
  const rows = filterRecords(filterOwnedQuotes(result.data || [], activeRole, userId, providerId), filters);
  return <Workspace role={role === "auto" ? "any" : role} title="Quotes">
    {role === "auto" && !activeRole ? <Message error>Quotes are available to customers and service providers.</Message> : <>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-slate-600">{activeRole === "customer" ? "Review the service details and requirements you sent to providers." : "Review customer quote requests and prepare bookings."}</p>{activeRole === "customer" && <Link href="/cateringServices/allPost" className={`${buttonClass} w-full sm:w-auto`}>Find a caterer</Link>}</div>
      <div className="mb-5 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-[0_4px_16px_rgba(20,40,75,.035)] sm:p-4"><RecordFilters filters={filters} rows={result.data || []} onChange={next => { setFilters(next); setPage(1); }} statuses={["GENERATED", "PENDING", "PAID", "PARTIALLY_PAID", "OVERDUE"]} compactOnMobile={activeRole === "customer"} /></div>
      {result.isFetching && <CardGridSkeleton count={4} />}{result.error && <ApiError error={result.error} retry={result.refetch} />}
      {!result.isFetching && !rows.length && !result.error && <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-500"><FileText size={22} /></span><h2 className="mt-4 font-semibold text-slate-900">{filters.search || filters.status ? "No matching quote requests" : activeRole === "customer" ? "No quote requests yet" : "No quotes to review"}</h2><p className="mx-auto mt-1 max-w-md text-sm text-slate-500">{activeRole === "customer" ? "When you request a quote from a provider, the request and its status will appear here." : "New customer requests will appear here when providers send them."}</p>{activeRole === "customer" && <Link href="/cateringServices/allPost" className="mt-5 inline-flex rounded-xl bg-[#0b2447] px-4 py-2.5 text-sm font-semibold text-white">Browse catering services</Link>}</div>}
      {!result.isFetching && !result.error && rows.length > 0 && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{rows.slice((page - 1) * 12, page * 12).map(row => {
        const details = parseQuoteDetails(row.customerNotes);
        const requestNotes = parseQuoteRequestNotes(row.customerNotes);
        const event = requestNotes?.eventDetails;
        return <article key={row.id} className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_6px_22px_rgba(20,40,75,.045)] transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_14px_30px_rgba(20,40,75,.1)]"><div className="h-1 bg-gradient-to-r from-violet-600 via-blue-500 to-sky-300" /><div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4"><span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 text-violet-700"><FileText size={19} /></span><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${quoteTone(row.status)}`}>{quoteStatus(row.status)}</span></div><div className="flex flex-1 flex-col p-5"><h2 className="line-clamp-2 text-lg font-semibold text-slate-950">{row.serviceName || row.quoteReference || "Service quote"}</h2><p className="mt-1 truncate text-xs text-slate-500">Ref {row.quoteReference || String(row.id).slice(0, 10)}</p>{activeRole === "provider" && <p className="mt-3 text-sm text-slate-600">{String(row.serviceType || "Service").replaceAll("_", " ")} - Customer {String(row.customerId || "").slice(0, 8)}</p>}
          <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Estimated budget</p><p className="mt-1 text-lg font-semibold text-slate-900">{details ? `${money(details.minBudget)} - ${money(details.maxBudget)}` : formatQuoteBudget(row.budget)}</p>
          {(event || details) && <div className="mt-4 flex flex-wrap gap-2">{(event?.eventName || details?.eventDate) && <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600"><CalendarDays size={13} />{event?.eventName || details?.eventDate}</span>}{(event?.eventType || details?.eventType) && <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600"><MapPin size={13} />{event?.eventType || details?.eventType}</span>}{(event?.noOfGuest || details?.guests) && <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600"><Users size={13} />{event?.noOfGuest || details?.guests} guests</span>}</div>}
          {(requestNotes?.message || (row.customerNotes && !details && !requestNotes)) && <p className="mt-4 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">{requestNotes?.message || row.customerNotes}</p>}
          <Link className="mt-5 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#102b52] text-sm font-semibold text-white transition hover:bg-blue-800" href={activeRole === "customer" ? `/quotes/${row.id}` : `/provider/manual-booking?quoteId=${encodeURIComponent(row.id)}`}>{activeRole === "customer" ? "View request details" : "Prepare booking"}<ArrowUpRight size={15} /></Link>
        </div></article>;
      })}</div>}
      {!result.isFetching && rows.length > 0 && <Pager page={page} count={rows.length} onChange={setPage} />}
    </>}
  </Workspace>;
}

export function QuoteDetailsPage({ id }: { id: string; role: "customer" | "provider" }) {
  const { user, userId } = useCurrentUser();
  const result = useOperationRecordQuery(`/requestQuote/${encodeURIComponent(id)}`, { skip: !userId || !user });
  const quote = result.data;
  const viewerRole = quote?.customerId === userId ? "customer" : quote?.serviceProvider === userId ? "provider" : null;
  const allowed = Boolean(viewerRole);
  const details = parseQuoteDetails(quote?.customerNotes);
  const requestNotes = parseQuoteRequestNotes(quote?.customerNotes);
  const eventDetails = requestNotes?.eventDetails;
  return <Workspace role="any" title="Quote details">
    {result.isFetching && <PageSkeleton />}{result.error && <ApiError error={result.error} retry={result.refetch} />}{quote && !allowed && <Message error>This quote does not belong to your account.</Message>}
    {allowed && quote && viewerRole && <><article className="overflow-hidden rounded-[26px] border border-slate-200/80 bg-white shadow-[0_16px_42px_rgba(16,43,82,.08)]"><header className="relative isolate flex flex-col gap-4 overflow-hidden border-b border-slate-100 bg-[#102b52] p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8"><div><p className="text-xs font-semibold uppercase tracking-wider text-blue-100">Quote request</p><h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">{quote.serviceName || quote.quoteReference || "Service quote"}</h2><p className="mt-1 text-sm text-blue-100/80">Reference {quote.quoteReference || quote.id}</p></div><span className={`w-fit rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white`}>{quoteStatus(quote.status)}</span></header>
      <div className="grid gap-6 p-5 sm:grid-cols-[minmax(0,1fr)_260px] sm:p-7"><div><h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Request details</h3><dl className="mt-4 grid gap-4 sm:grid-cols-2">{details ? Object.entries(details).filter(([key]) => !["version", "currency", "minBudget", "maxBudget"].includes(key)).map(([key, value]) => <div key={key} className="rounded-2xl border border-slate-100 bg-gradient-to-br from-slate-50 to-white p-4"><dt className="text-xs font-medium capitalize text-slate-500">{key.replace(/([A-Z])/g, " $1")}</dt><dd className="mt-1 break-words whitespace-pre-wrap text-sm font-medium text-slate-900">{String(value || "Not provided")}</dd></div>) : <div className="sm:col-span-2 rounded-xl bg-slate-50 p-4"><dt className="text-xs font-medium text-slate-500">Customer notes</dt><dd className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{requestNotes?.message || quote.customerNotes || "No additional message."}</dd></div>}</dl>{eventDetails && <section className="mt-7"><h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Event requirements</h3><dl className="mt-3 grid gap-3 sm:grid-cols-2">{Object.entries(eventDetails).map(([key, value]) => <div key={key} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm"><dt className="text-xs capitalize text-slate-500">{key.replace(/([A-Z])/g, " $1")}</dt><dd className="mt-1 text-sm font-medium text-slate-900">{String(value || "Not provided")}</dd></div>)}</dl></section>}</div>
      <aside className="h-fit rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-5 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Budget range</p><p className="mt-2 text-xl font-semibold text-slate-950">{details ? `${money(details.minBudget)} - ${money(details.maxBudget)}` : formatQuoteBudget(quote.budget)}</p><div className="mt-4 border-t border-slate-200 pt-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Customer</p><p className="mt-1 text-sm font-medium text-slate-900">{viewerRole === "customer" ? `${user?.firstName || ""} ${user?.lastName || ""}` : quote.customer?.firstName ? `${quote.customer.firstName} ${quote.customer.lastName || ""}` : `Account ${quote.customerId}`}</p><p className="mt-1 break-all text-xs text-slate-500">{viewerRole === "customer" ? user?.email : quote.customer?.email || "Email not available"}</p></div></aside></div></article>
      {quote.booking?.id ? <Link className={`${buttonClass} mt-5`} href={`/${viewerRole === "customer" ? "bookings" : "provider/bookings"}/${quote.booking.id}`}>View booking and invoices</Link> : <><Message>Quote response actions are not available yet. No booking has been created for this request.</Message>{viewerRole === "provider" && <Link className={buttonClass} href={`/provider/manual-booking?quoteId=${quote.id}`}>Prepare booking</Link>}</>}
    </>}
  </Workspace>;
}
