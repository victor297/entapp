"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarDays, ChevronRight, CreditCard } from "lucide-react";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useOperationListQuery, useCustomerBookingsQuery } from "@/redux/services/operationsApi";
import { bookingStatus, paymentStatus, filterRecords, money } from "@/lib/operations";
import { Workspace, ApiError, Message, Pager, buttonClass } from "./Workspace";
import RecordFilters, { emptyFilters } from "./RecordFilters";
import { CardGridSkeleton, TableSkeleton } from "./LoadingSkeleton";

export default function BookingsPage({ role, serviceType }: { role: "admin" | "provider" | "customer" | "auto"; serviceType?: string }) {
  const { userId, user } = useCurrentUser();
  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const activeRole = role === "auto" ? user?.userType === "SERVICE_PROVIDER" ? "provider" : user?.userType === "CUSTOMER" ? "customer" : null : role;
  const ready = Boolean(userId && user && activeRole && user.userType === (activeRole === "admin" ? "ADMIN" : activeRole === "provider" ? "SERVICE_PROVIDER" : "CUSTOMER"));
  const provider = useOperationListQuery({ resource: "/booking", params: activeRole === "provider" ? { serviceProvider: userId } : {} }, { skip: !ready || activeRole !== "provider" });
  const customer = useCustomerBookingsQuery(userId, { skip: !ready || activeRole !== "customer" });
  const result = activeRole === "customer" ? customer : provider;
  const owned = (result.data ?? []).filter(row => (!serviceType || row.serviceType === serviceType) && (activeRole !== "provider" || row.serviceProvider === userId) && (activeRole !== "customer" || row.customerId === userId));
  const rows = filterRecords(owned, filters);
  const isCustomer = activeRole === "customer";
  return <Workspace role={role === "auto" ? "any" : role} title="Bookings">
    {role === "auto" && !activeRole && <Message error>Bookings are available to customers and service providers.</Message>}
    {activeRole === "provider" && <Link href={`/provider/manual-booking${serviceType ? `?serviceType=${serviceType}` : ""}`} className={`${buttonClass} mb-5`}>Create a booking</Link>}
    <RecordFilters rows={owned} filters={filters} onChange={next => { setFilters(next); setPage(1); }} statuses={["PENDING", "CONFIRMED", "RESERVED", "POSTPONED", "CANCELED", "COMPLETED"]} compactOnMobile={isCustomer} />
    {result.isFetching && (isCustomer ? <CardGridSkeleton count={4} /> : <TableSkeleton rows={6} columns={7} />)}
    {result.error && <ApiError error={result.error} retry={result.refetch} />}
    {!result.isFetching && !result.error && activeRole && !rows.length && <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-500"><CalendarDays size={22} /></span><h2 className="mt-4 font-semibold text-slate-900">{filters.search || filters.status || filters.start || filters.end ? "No matching bookings" : "No bookings yet"}</h2><p className="mt-1 text-sm text-slate-500">{filters.search || filters.status || filters.start || filters.end ? "Adjust your filters to see more results." : "When you book a venue or service, its details and updates will appear here."}</p>{isCustomer && <Link className="mt-5 inline-flex rounded-xl bg-[#0b2447] px-4 py-2.5 text-sm font-semibold text-white" href="/event-center">Explore event centers</Link>}</div>}
    {!result.isFetching && !result.error && rows.length > 0 && (isCustomer ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{rows.slice((page - 1) * 12, page * 12).map(row => {
      const href = `/bookings/${row.id}`;
      const normalized = String(row.status).toUpperCase();
      const tone = ["CONFIRMED", "BOOKED", "COMPLETED"].includes(normalized) ? "bg-emerald-50 text-emerald-700" : ["CANCELED", "CANCELLED"].includes(normalized) ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700";
      return <article key={row.id} className="group relative min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_6px_22px_rgba(20,40,75,.045)] transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_14px_30px_rgba(20,40,75,.1)]"><div className="h-1 bg-gradient-to-r from-blue-600 via-indigo-500 to-sky-300" /><div className="p-5">
        <div className="flex items-start justify-between gap-3"><span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200"><CalendarDays size={13} />{row.createdAt ? new Date(row.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "Booking"}</span><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${tone}`}>{bookingStatus(row.status)}</span></div>
        <h2 className="mt-4 line-clamp-2 text-lg font-semibold text-slate-950">{row.serviceName || "Service booking"}</h2><p className="mt-1 truncate text-xs text-slate-500">Ref {row.bookingReference || String(row.id).slice(0, 10)}</p>
        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3"><div><p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Payment</p><p className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800"><CreditCard size={14} />{paymentStatus(row.paymentStatus)}</p></div><div className="text-right"><p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Total</p><p className="mt-1 text-sm font-semibold text-slate-900">{money(row.total, row.currency)}</p></div></div>
        <Link href={href} className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#102b52] text-sm font-semibold text-white transition hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">View booking details<ChevronRight size={16} /></Link>
      </div></article>;
    })}</div> : <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm"><table className="w-full min-w-[850px] text-left text-sm"><thead><tr>{["Reference", "Listing", "Created", "Booking status", "Payment", "Total", ""].map(text => <th key={text}>{text}</th>)}</tr></thead><tbody>{rows.slice((page - 1) * 12, page * 12).map(row => <tr key={row.id}><td className="font-semibold text-slate-900">{row.bookingReference || row.id}</td><td>{row.serviceName || row.serviceId}</td><td>{row.createdAt ? new Date(row.createdAt).toLocaleDateString("en-GB") : "—"}</td><td>{bookingStatus(row.status)}</td><td>{paymentStatus(row.paymentStatus)}</td><td className="font-semibold text-slate-900">{money(row.total, row.currency)}</td><td><Link className="font-semibold text-blue-700 hover:text-blue-900" href={`/${activeRole === "provider" ? "provider/bookings" : "admin/bookings"}/${row.id}`}>View booking</Link></td></tr>)}</tbody></table></div>)}
    {!result.isFetching && !result.error && rows.length > 0 && <Pager page={page} count={rows.length} onChange={setPage} />}
  </Workspace>;
}
