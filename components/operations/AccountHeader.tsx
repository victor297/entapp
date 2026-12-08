"use client";

import Link from "next/link";
import { Bell, Menu, Search, Settings } from "lucide-react";
import { useCurrentUser } from "@/hooks/useCurrentUser";

export default function AccountHeader({ setIsSidebarOpen }: { setIsSidebarOpen: (open: boolean) => void }) {
  const { user } = useCurrentUser();
  const admin = user?.userType === "ADMIN";
  const catering = user?.serviceProvider?.serviceType === "CATERING";
  const settingsHref = admin ? "/admin/settings" : `/${catering ? "cateringServiceManagement" : "eventServiceManagement"}/settings`;
  const initials = `${user?.firstName?.[0] || ""}${user?.lastName?.[0] || ""}`.toUpperCase() || "U";
  return <header className="sticky top-0 z-20 flex min-h-[76px] items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur sm:px-7"><div className="flex min-w-0 items-center gap-3"><button aria-label="Open navigation" className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 md:hidden" onClick={() => setIsSidebarOpen(true)}><Menu size={20} /></button><div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-400 lg:flex"><Search size={16} /><span>Search workspace</span><kbd className="ml-8 rounded bg-white px-1.5 py-0.5 text-[10px] text-slate-400">⌘ K</kbd></div><div className="min-w-0 lg:hidden"><p className="truncate text-sm font-semibold text-slate-900">Ent App operations</p><p className="truncate text-xs text-slate-500">Manage your workspace</p></div></div><div className="flex items-center gap-2 sm:gap-4"><Link href="/notifications" aria-label="Notification centre" className="relative rounded-xl p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-800"><Bell size={19} /><span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#f4b41f]" /></Link><Link aria-label="Account settings" href={settingsHref} className="rounded-xl p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-800"><Settings size={19} /></Link><span className="grid h-9 w-9 place-items-center rounded-full bg-[#0b2447] text-xs font-bold text-white">{initials}</span></div></header>;
}
