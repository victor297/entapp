"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ChevronRight, LayoutDashboard } from "lucide-react";
import Header from "@/components/layouts/Header";
import SideBar from "@/components/layouts/SideBar";
import ServiceProviderSideBar from "@/components/layouts/ServiceProviderSideBar";
import Navbar from "@/components/layouts/Navbar";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { getApiError } from "@/hooks/getApiError";
import { PageSkeleton } from "./LoadingSkeleton";

export const fieldClass = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:bg-slate-50";
export const buttonClass = "inline-flex min-h-10 items-center justify-center rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50";
export function Message({ children, error = false }: { children: ReactNode; error?: boolean }) {
  if (!error && typeof children === "string" && /^loading\b/i.test(children.trim())) return <div role="status" aria-label="Loading content" className="my-4 animate-pulse rounded-2xl border border-slate-200 bg-white p-4"><span className="sr-only">Loading content</span><span className="block h-3 w-32 rounded-full bg-slate-200" /><span className="mt-3 block h-3 w-full max-w-xl rounded-full bg-slate-100" /></div>;
  return <div role={error ? "alert" : "status"} className={`my-4 rounded-xl border p-4 ${error ? "border-red-200 bg-red-50 text-red-800" : "border-blue-100 bg-blue-50 text-blue-900"}`}>{children}</div>;
}
export function ApiError({ error, retry }: { error: unknown; retry?: () => void }) { return <Message error>{getApiError(error, "We couldn't load this information. Please try again.")} {retry && <button onClick={retry} className="ml-3 underline">Try again</button>}</Message>; }
export function Workspace({ title, role, children, showTitle = true }: { title: string; role: "admin" | "provider" | "customer" | "any"; children: ReactNode; showTitle?: boolean }) {
  const session = useCurrentUser(); const [open, setOpen] = useState(false); const pathname = usePathname();
  if (session.isCheckingAuth) return <><div className="h-20 animate-pulse bg-white" /><PageSkeleton /></>;
  if (!session.isLoggedIn || !session.user) return <main className="mx-auto max-w-xl p-10 text-gray-900"><h1 className="text-2xl font-semibold">{title}</h1><Message>Please sign in to load your account details.</Message><Link className={buttonClass} href={`/login?reauth=1&returnTo=${typeof window !== "undefined" ? encodeURIComponent(window.location.pathname + window.location.search) : "/"}`}>Sign in</Link></main>;
  const allowed = role === "any" || session.user.userType === (role === "admin" ? "ADMIN" : role === "provider" ? "SERVICE_PROVIDER" : "CUSTOMER");
  if (!allowed) return <main className="p-10"><Message error>This page is not available for your account.</Message><Link href="/">Return home</Link></main>;
  const accountRole: "admin" | "provider" | "customer" = session.user.userType === "ADMIN" ? "admin" : session.user.userType === "SERVICE_PROVIDER" ? "provider" : "customer";
  const effectiveRole = role === "any" ? accountRole : role;
  const dashboard = effectiveRole === "admin" || effectiveRole === "provider";
  const customer = effectiveRole === "customer";
  const pageCopy: Record<string, string> = {
    Bookings: "Track every service, date, and payment in one place.",
    Quotes: "Review provider responses and the details you shared.",
    "Booking details": "Review your schedule, payment status, and provider updates.",
    "Quote details": "Your event requirements and provider quote, together.",
    "My profile": "Keep your contact details and account security up to date.",
    "Refund requests": "Submit a request and follow its progress.",
    Disputes: "Review payment concerns and their resolution status.",
    Invoices: "See what is due and review your payment history.",
  };
  const customerParent = pathname.startsWith("/bookings/") ? { label: "Bookings", href: "/bookings" }
    : pathname.startsWith("/quotes/") ? { label: "Quotes", href: "/quotes" }
    : pathname.startsWith("/customer/payments") || pathname.startsWith("/customer/invoices") ? { label: "Payments", href: "/customer/invoices" }
    : pathname.startsWith("/customer/messages") ? { label: "Messages", href: "/customer/messages" }
    : pathname.startsWith("/customer/disputes") ? { label: "Disputes", href: "/customer/disputes" }
    : pathname.startsWith("/customer/refunds") ? { label: "Refunds", href: "/customer/refunds" }
    : pathname.startsWith("/customer/profile") ? { label: "Profile", href: "/customer/profile" }
    : pathname.startsWith("/customer/wallet") ? { label: "Wallet", href: "/customer/wallet" }
    : pathname.startsWith("/saved-listings") ? { label: "Saved", href: "/saved-listings" }
    : null;
  return <div className="min-h-screen overflow-x-clip bg-[#f5f7fb] text-slate-900">{effectiveRole === "admin" ? <SideBar isOpen={open} toggleSidebar={() => setOpen(!open)} /> : effectiveRole === "provider" ? <ServiceProviderSideBar isOpen={open} toggleSidebar={() => setOpen(!open)} /> : <Navbar />}<div className={dashboard ? "md:ml-72" : ""}><>{dashboard && <Header setIsSidebarOpen={setOpen} />}<main className={`mx-auto ${customer ? "max-w-[1320px] px-4 pb-10 pt-6 sm:px-6 sm:pt-8 lg:px-8" : "max-w-[1440px] p-4 sm:p-6 lg:p-7"}`}>{showTitle && (customer ? <header className="mb-6 flex flex-col gap-2 border-b border-slate-200/80 pb-5 sm:mb-7 sm:pb-6"><nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 overflow-hidden text-xs font-medium text-slate-500"><Link href="/customer" className="inline-flex shrink-0 items-center gap-1.5 rounded-md py-1 transition hover:text-blue-800"><LayoutDashboard size={14} />Overview</Link>{customerParent && <><ChevronRight size={14} className="shrink-0 text-slate-300" /><Link href={customerParent.href} className="shrink-0 rounded-md py-1 transition hover:text-blue-800">{customerParent.label}</Link></>}{title.toLowerCase() !== "overview" && ((customerParent && title.toLowerCase() !== customerParent.label.toLowerCase()) || !customerParent) ? <><ChevronRight size={14} className="shrink-0 text-slate-300" /><span aria-current="page" className="truncate text-slate-800">{title}</span></> : null}</nav><p className="mt-1 text-[10px] font-bold uppercase tracking-[.17em] text-blue-700">Customer account</p><h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-[30px]">{title}</h1>{pageCopy[title] && <p className="max-w-2xl text-sm leading-6 text-slate-600">{pageCopy[title]}</p>}</header> : <h1 className="mb-6 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">{title}</h1>)}{children}</main></></div></div>;
}
export function Pager({ page, count, size = 12, onChange }: { page: number; count: number; size?: number; onChange: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(count / size));
  return <nav aria-label="Results pages" className="mt-6 flex items-center justify-between gap-4"><button className={buttonClass} disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button><span>Page {page} of {pages} · {count} results</span><button className={buttonClass} disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button></nav>;
}
