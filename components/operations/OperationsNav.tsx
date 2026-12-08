"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { BarChart3, Bell, Building2, CalendarDays, CircleDollarSign, FileText, Headphones, LayoutDashboard, LogOut, MessageCircle, Search, Settings, ShieldCheck, Sparkles, Ticket, Users, WalletCards, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { clearBookmarkState } from "@/lib/bookmark-state";

type Role = "admin" | "provider";
type NavItem = [string, string, LucideIcon];

export default function OperationsNav({ role, isOpen, toggleSidebar }: { role: Role; isOpen: boolean; toggleSidebar: () => void }) {
  const { user, userId } = useCurrentUser();
  const pathname = usePathname();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const catering = user?.serviceProvider?.serviceType === "CATERING";
  const base = catering ? "/cateringServiceManagement" : "/eventServiceManagement";
  const groups: { label: string; links: NavItem[] }[] = role === "admin" ? [
    { label: "Workspace", links: [["Overview", "/admin", LayoutDashboard], ["Bookings", "/admin/bookings", CalendarDays], ["Event centers", "/admin/manage-event-center", Building2], ["Catering services", "/admin/manage-catering-services", Ticket], ["Users", "/admin/users", Users], ["Providers", "/admin/provider", ShieldCheck]] },
    { label: "Finance", links: [["Payments", "/admin/payments", CircleDollarSign], ["Invoices", "/admin/invoices", FileText], ["Revenue ledger", "/admin/revenue", BarChart3], ["Disputes", "/admin/disputes", ShieldCheck], ["Refunds", "/admin/refunds", CircleDollarSign], ["Withdrawals", "/admin/withdrawals", WalletCards]] },
    { label: "Configuration", links: [["Subscriptions", "/admin/subscription-management", Sparkles], ["KYC & certification fees", "/admin/fees", CircleDollarSign], ["Geography", "/admin/geography", Building2], ["Verification", "/admin/kyc", ShieldCheck], ["Settings", "/admin/settings", Settings], ["Support", "/admin/support", Headphones]] },
  ] : [
    { label: "Workspace", links: [["Overview", `${base}/${catering ? "cateringServiceDashboard" : "eventServiceDashboard"}`, LayoutDashboard], ["Bookings", `${base}/manage-bookings`, CalendarDays], ["Messages", "/provider/messages", MessageCircle], ["Quotes", `${base}/manage-quotes`, FileText], ["Event centers", "/eventServiceManagement/manage-event-center", Building2], ["Catering services", "/cateringServiceManagement/manage-catering-services", Ticket], ["Time slots", "/provider/availability", CalendarDays]] },
    { label: "Finance", links: [["Invoices", "/provider/invoices", FileText], ["Wallet", "/provider/wallet", WalletCards], ["Withdrawals", "/provider/withdrawals", CircleDollarSign], ["Disputes", "/provider/disputes", ShieldCheck], ["Refunds", "/provider/refunds", CircleDollarSign], ["Subscriptions", "/provider/subscriptions", Sparkles]] },
    { label: "Account", links: [["Verification", "/provider/verification", ShieldCheck], ["Settings", `${base}/settings`, Settings], ["Support", "/support", Headphones]] },
  ];
  function logout() { clearBookmarkState(userId); if (userId) localStorage.removeItem(`current-user:${userId}`); for (const storage of [localStorage, sessionStorage]) for (const key of ["user_id", "access_token", "refresh_token", "token_expiry"]) storage.removeItem(key); window.dispatchEvent(new Event("auth-change")); router.push("/login"); }
  const initials = `${user?.firstName?.[0] || ""}${user?.lastName?.[0] || ""}`.toUpperCase() || (role === "admin" ? "AD" : "SP");
  return <>{isOpen && <button aria-label="Close navigation" onClick={toggleSidebar} className="fixed inset-0 z-30 bg-slate-950/50 md:hidden" />}<aside className={`fixed inset-y-0 left-0 z-40 flex w-[272px] flex-col bg-[#0b2447] text-white shadow-2xl transition-transform duration-200 md:translate-x-0 ${isOpen ? "translate-x-0" : "-translate-x-full"}`}>
    <div className="flex h-[76px] items-center justify-between border-b border-white/10 px-5"><Link href="/" aria-label="Ent App home" className="flex items-center gap-3"><Image src="/logo-footer.png" alt="Ent App home" width={142} height={44} unoptimized className="brightness-0 invert" /></Link><button aria-label="Close navigation" onClick={toggleSidebar} className="rounded-lg p-2 text-white/70 hover:bg-white/10 md:hidden"><X size={18} /></button></div>
    <div className="mx-4 mt-5 flex items-center gap-3 rounded-xl bg-white/10 px-3 py-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#f4b41f] text-xs font-bold text-[#0b2447]">{initials}</span><span className="min-w-0"><span className="block truncate text-sm font-semibold">{user?.firstName || (role === "admin" ? "Administrator" : "Provider")}</span><span className="block text-[11px] text-white/55">{role === "admin" ? "Platform admin" : "Service provider"}</span></span></div>
    <label className="mx-4 mt-4 flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/50"><Search size={14} /><span className="sr-only">Filter navigation</span><input aria-label="Filter navigation" value={search} onChange={event => setSearch(event.target.value)} placeholder="Find a page" className="min-w-0 bg-transparent text-xs text-white outline-none placeholder:text-white/40" /></label>
    <nav aria-label="Operations navigation" className="mt-5 flex-1 overflow-y-auto px-3 pb-4">{groups.map(group => { const links = group.links.filter(([label]) => label.toLowerCase().includes(search.toLowerCase())); return <div key={group.label} className="mb-6"><p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[.18em] text-white/40">{group.label}</p><div className="space-y-1">{links.map(([label, href, Icon]) => { const active = pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`)); return <Link key={href} href={href} onClick={() => { if (isOpen) toggleSidebar(); }} className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] transition ${active ? "bg-white text-[#0b2447] shadow-lg shadow-slate-950/10" : "text-white/70 hover:bg-white/10 hover:text-white"}`}><Icon size={17} strokeWidth={active ? 2.3 : 1.9} /><span>{label}</span>{active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#f4b41f]" />}</Link>; })}</div></div>; })}</nav>
    <div className="border-t border-white/10 p-3"><Link href="/notifications" className="mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] text-white/70 hover:bg-white/10 hover:text-white"><Bell size={17} /><span>Notifications</span></Link><button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] text-white/60 hover:bg-red-400/10 hover:text-red-200"><LogOut size={17} /><span>Log out</span></button></div>
  </aside></>;
}
