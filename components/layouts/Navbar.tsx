"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Bell, Building2, CalendarDays, CircleDollarSign, FileText, Heart, LayoutDashboard, LogOut, Menu, MessageCircle, MessageCircleQuestion, MoreHorizontal, RefreshCcw, ShieldAlert, UserRound, UtensilsCrossed, WalletCards, X } from "lucide-react";
import { useState, useEffect } from "react";
import clsx from "clsx";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { clearBookmarkState } from "@/lib/bookmark-state";
import { useRouter } from "next/navigation";
import { usePathname } from "next/navigation";
import {
  UserType,
  ServiceType,
  useGetMeQuery,
} from "@/redux/services/authApi";

interface NavbarProps {
  variant?: "default" | "hero";
}

export default function Navbar({ variant = "default" }: NavbarProps) {
  const [isScrolling, setIsScrolling] = useState(false);
  const [openMobileMenu, setOpenMobileMenu] = useState(false);
  const [openMoreMenu, setOpenMoreMenu] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  // Get user data when userId is available
  const { user: cachedUser, isCheckingAuth: isLoadingUser } = useCurrentUser();
  const meQuery = useGetMeQuery(undefined, { skip: !isLoggedIn });
  const user = meQuery.data ?? cachedUser;
  const isCustomer = isLoggedIn && user?.userType === UserType.CUSTOMER;
  const userError = !user;

  // Check authentication status on component mount
  useEffect(() => {
    checkAuthStatus();
  }, []);

  // Keep the public navbar in sync when login/logout happens in the same tab.
  // The auth pages dispatch this event after storage is updated.
  useEffect(() => {
    const syncAuth = () => checkAuthStatus();
    window.addEventListener("auth-change", syncAuth);
    window.addEventListener("storage", syncAuth);
    return () => {
      window.removeEventListener("auth-change", syncAuth);
      window.removeEventListener("storage", syncAuth);
    };
  }, []);

  useEffect(() => {
    if (!openMobileMenu) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMobileMenu(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [openMobileMenu]);

  useEffect(() => {
    setOpenMoreMenu(false);
  }, [pathname]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolling(window.scrollY > 0);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const checkAuthStatus = () => {
    const accessToken =
      localStorage.getItem("access_token") ||
      sessionStorage.getItem("access_token");
    const storedUserId =
      localStorage.getItem("user_id") || sessionStorage.getItem("user_id");

    setIsLoggedIn(!!accessToken);
    if (storedUserId) {
      setUserId(storedUserId);
    }
    setIsCheckingAuth(false); // Auth check complete
  };

  const handleLogout = () => {
    clearBookmarkState(userId);
    if (userId) localStorage.removeItem(`current-user:${userId}`);
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("token_expiry");
    localStorage.removeItem("user_id");
    sessionStorage.removeItem("access_token");
    sessionStorage.removeItem("refresh_token");
    sessionStorage.removeItem("user_id");
    window.dispatchEvent(new Event("auth-change"));

    setIsLoggedIn(false);
    setUserId(null);
    setOpenMobileMenu(false);
    router.push("/");
  };

  const handleLogin = () => {
    setOpenMobileMenu(false);
    router.push("/login");
  };

  const handleSignup = () => {
    setOpenMobileMenu(false);
    router.push("/signup");
  };

  const accountLinks = [
    { label: "Overview", href: "/customer", icon: LayoutDashboard },
    { label: "Bookings", href: "/bookings", icon: CalendarDays },
    { label: "Messages", href: "/customer/messages", icon: MessageCircle },
    { label: "Quotes", href: "/quotes", icon: FileText },
    { label: "Saved", href: "/saved-listings", icon: Heart },
    { label: "Payments", href: "/customer/invoices", icon: CircleDollarSign },
    ...(process.env.NEXT_PUBLIC_ENABLE_CUSTOMER_WALLET_FUNDING === "true"
      ? [{ label: "Wallet", href: "/customer/wallet", icon: WalletCards }]
      : []),
    { label: "Disputes", href: "/customer/disputes", icon: ShieldAlert },
    { label: "Refunds", href: "/customer/refunds", icon: RefreshCcw },
    { label: "Profile", href: "/customer/profile", icon: UserRound },
  ];
  const exploreLinks = [
    { label: "Event Centers", href: "/event-center", icon: Building2 },
    { label: "Catering Services", href: "/cateringServices/allPost", icon: UtensilsCrossed },
    { label: "Support", href: "/support", icon: MessageCircleQuestion },
    { label: "Notifications", href: "/notifications", icon: Bell },
  ];
  const navLinks = isCustomer ? [accountLinks[0], ...exploreLinks.slice(0, 2), ...accountLinks.slice(1)] : [
    ...exploreLinks.slice(0, 2),
    ...(isLoggedIn ? [
      { label: "Quotes", href: "/quotes", icon: MessageCircleQuestion },
      { label: "Bookings", href: "/bookings", icon: LayoutDashboard },
      { label: "Saved Listings", href: "/saved-listings", icon: Building2 },
    ] : []),
    ...exploreLinks.slice(2),
  ];
  const customerPrimaryLinks = [accountLinks[0], ...exploreLinks.slice(0, 2), accountLinks[1], accountLinks[2]];
  const customerMoreLinks = [...accountLinks.slice(3), ...exploreLinks.slice(2)];

  const isLinkActive = (href: string) => {
    if (href === "/customer") return pathname === href;
    if (href === "/customer/invoices") return pathname.startsWith(href) || pathname.startsWith("/customer/payments");
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  // Get user's first name for display
  const userName = user ? `${user.firstName}` : "";

  // Dashboard link for service providers and admins
  const getDashboardLink = (): string | null => {
    if (!user) return null;
    if (user.userType === UserType.ADMIN) return "/admin";
    if (user.userType === UserType.CUSTOMER) return "/customer";
    if (user.userType === UserType.SERVICE_PROVIDER) {
      const serviceType = user.serviceProvider?.serviceType;
      if (serviceType === ServiceType.CATERING)
        return "/cateringServiceManagement/cateringServiceDashboard";
      return "/eventServiceManagement/eventServiceDashboard";
    }
    return null;
  };
  const dashboardLink = getDashboardLink();

  // Show loading skeleton until auth check is complete
  if (isCheckingAuth) {
    return (
      <nav
        className={clsx(
          "h-20 flex items-center justify-center",
          variant === "hero"
            ? "relative text-white"
            : "relative bg-white/95 text-gray-800 px-6 md:px-20"
        )}
      >
        <div className="flex w-full max-w-[1320px] items-center justify-between gap-3">
          <div>
            <div className="w-32 h-8 bg-gray-300 rounded animate-pulse"></div>
          </div>

          {/* Desktop Links Skeleton */}
          <div className="hidden md:flex items-center gap-8 flex-1 justify-center">
            {[1, 2, 3, 4, 5].map((item) => (
              <div
                key={item}
                className="w-16 h-4 bg-gray-300 rounded animate-pulse"
              ></div>
            ))}
          </div>

          {/* Desktop Auth Buttons Skeleton */}
          <div className="hidden md:flex gap-4 items-center">
            <div className="w-24 h-8 bg-gray-300 rounded animate-pulse"></div>
            <div className="w-20 h-8 bg-gray-300 rounded animate-pulse"></div>
          </div>

          {/* Mobile Menu Toggle Skeleton */}
          <div className="md:hidden">
            <div className="w-6 h-6 bg-gray-300 rounded animate-pulse"></div>
          </div>
        </div>
      </nav>
    );
  }

  return (
    <nav
      className={clsx(
        "h-20 flex items-center justify-center",
        isScrolling
          ? "fixed top-0 left-0 right-0 z-50 bg-white/95 px-4 text-gray-800 shadow-lg md:px-6 xl:px-8"
          : variant === "hero"
            ? "relative text-white"
            : "relative text-gray-800 px-4 md:px-6 xl:px-8"
      )}
    >
      <div className="flex w-full max-w-[1320px] items-center justify-between gap-3">
        <div className="shrink-0">
          <Link href="/">
            <Image
              src={variant === "hero" && !isScrolling ? "/logo.png" : "/logo-footer.png"}
              alt="Ent App home"
              width={150}
              height={100}
              className="object-contain"
              unoptimized
            />
          </Link>
        </div>

        {/* Desktop Links */}
        <div className={clsx("hidden min-w-0 flex-1 items-center justify-center gap-0.5", isCustomer ? "lg:flex" : "md:flex")}>
          {(isCustomer ? customerPrimaryLinks : navLinks).map((link) => (
            <Link
              key={link.label}
              href={link.href}
              aria-current={isCustomer && isLinkActive(link.href) ? "page" : undefined}
              className={clsx(
                "whitespace-nowrap rounded-xl px-2 py-2 text-xs font-semibold transition xl:px-2.5",
                isCustomer && isLinkActive(link.href)
                  ? "bg-[#102b52] text-white shadow-sm"
                  : variant === "hero" && !isScrolling
                    ? "text-white hover:bg-white/10"
                    : "text-slate-700 hover:bg-slate-100 hover:text-blue-800"
              )}
            >
              {link.label}
            </Link>
          ))}
          {isCustomer && (
            <div className="relative shrink-0">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={openMoreMenu}
                onClick={() => setOpenMoreMenu((open) => !open)}
                className={clsx(
                  "inline-flex items-center gap-1 whitespace-nowrap rounded-xl px-2 py-2 text-xs font-semibold transition",
                  customerMoreLinks.some((link) => isLinkActive(link.href))
                    ? "bg-[#102b52] text-white shadow-sm"
                    : variant === "hero" && !isScrolling
                      ? "text-white hover:bg-white/10"
                      : "text-slate-700 hover:bg-slate-100 hover:text-blue-800"
                )}
              >
                More <MoreHorizontal size={15} aria-hidden="true" />
              </button>
              {openMoreMenu && (
                <div role="menu" className="absolute right-0 top-full z-[70] mt-2 w-48 rounded-2xl border border-slate-200 bg-white p-2 text-slate-700 shadow-xl">
                  {customerMoreLinks.map((link) => (
                    <Link
                      key={link.label}
                      href={link.href}
                      role="menuitem"
                      onClick={() => setOpenMoreMenu(false)}
                      className={clsx(
                        "flex items-center rounded-xl px-3 py-2.5 text-sm font-medium transition",
                        isLinkActive(link.href) ? "bg-blue-50 text-blue-800" : "hover:bg-slate-50 hover:text-blue-800"
                      )}
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Desktop Auth Buttons */}
        <div className="hidden shrink-0 items-center gap-2 md:flex lg:gap-3">
          {isLoggedIn ? (
            <>
              <div
                className={clsx(
                  "px-2 py-1 text-xs font-medium whitespace-nowrap",
                  variant === "hero" && !isScrolling
                    ? "text-white"
                    : "text-gray-700"
                )}
              >
                {isLoadingUser || meQuery.isLoading ? (
                  <span className="animate-pulse"></span>
                ) : userError ? (
                  <span>Welcome!</span>
                ) : (
                  <span>Welcome, {userName}!</span>
                )}
              </div>

              {dashboardLink && !isCustomer && (
                <Link
                  href={dashboardLink}
                  className="px-4 py-2 bg-[#0047AB] hover:bg-blue-700 rounded-md text-white text-sm font-medium cursor-pointer"
                >
                  Go to Dashboard
                </Link>
              )}

              <button
                onClick={handleLogout}
                className={clsx("rounded-xl px-3 py-2 text-xs font-semibold transition", isCustomer ? "border border-slate-200 bg-white text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700" : "bg-red-600 text-white hover:bg-red-700")}
              >
                {isCustomer ? "Log out" : "Logout"}
              </button>
            </>
          ) : (
            <>
              <button
                onClick={handleLogin}
                className={clsx(
                  "px-4 py-2 cursor-pointer",
                  variant === "hero" && !isScrolling
                    ? "text-white hover:text-blue-200"
                    : "text-gray-800 hover:text-blue-500"
                )}
              >
                Log in
              </button>
              <button
                onClick={handleSignup}
                className="px-4 py-2 bg-[#0047AB] hover:bg-blue-700 rounded-md text-white cursor-pointer"
              >
                Sign up
              </button>
            </>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          aria-label={openMobileMenu ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={openMobileMenu}
          aria-controls="mobile-navigation-drawer"
          className={clsx("grid h-11 w-11 place-items-center rounded-xl transition", isCustomer ? "lg:hidden" : "md:hidden", variant === "hero" && !isScrolling ? "text-white hover:bg-white/10" : "text-slate-800 hover:bg-slate-100")}
          onClick={() => setOpenMobileMenu(!openMobileMenu)}
        >
          {openMobileMenu ? <X size={23} /> : <Menu size={23} />}
        </button>
      </div>

      {/* Mobile Menu */}
      {openMobileMenu && (
        <div className={clsx("fixed inset-0 z-[100] bg-slate-950/45 backdrop-blur-[2px]", isCustomer ? "lg:hidden" : "md:hidden")}>
          <button type="button" aria-label="Close navigation menu" className="absolute inset-0 h-full w-full cursor-default" onClick={() => setOpenMobileMenu(false)} />
          <aside id="mobile-navigation-drawer" role="dialog" aria-modal="true" aria-label="Navigation menu" className="absolute inset-y-0 left-0 flex h-[100dvh] w-[min(88vw,360px)] flex-col border-r border-slate-200 bg-white text-slate-900 shadow-2xl animate-in slide-in-from-left duration-200" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-5 py-4">
              <Link href="/" onClick={() => setOpenMobileMenu(false)} className="inline-flex min-w-0 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-blue-600">
                <Image src={variant === "hero" && !isScrolling ? "/logo.png" : "/logo-footer.png"} alt="Entapp Tech home" width={180} height={56} className="h-12 w-auto object-contain object-left" unoptimized />
              </Link>
              <button type="button" aria-label="Close navigation menu" onClick={() => setOpenMobileMenu(false)} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"><X size={20} /></button>
            </div>

            {isLoggedIn && <div className="mx-4 mt-4 flex items-center gap-3 rounded-2xl bg-[#102b52] p-4 text-white shadow-sm">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/15 text-base font-semibold ring-1 ring-white/20">{user?.firstName?.charAt(0)?.toUpperCase() || "U"}</span>
              <span className="min-w-0"><span className="block text-[10px] font-semibold uppercase tracking-[.14em] text-blue-200">Your account</span>{isLoadingUser || meQuery.isLoading ? <span className="mt-2 block h-4 w-28 animate-pulse rounded bg-white/20" /> : <span className="mt-0.5 block truncate text-sm font-semibold">{userError ? "Welcome" : `Welcome, ${userName}`}</span>}</span>
            </div>}

            <div className="flex-1 overflow-y-auto px-3 pb-4">
              {isCustomer && <>
                <p className="px-2 pb-2 pt-5 text-[10px] font-bold uppercase tracking-[.16em] text-slate-400">Your workspace</p>
                <div className="space-y-1">{accountLinks.map((link) => {
                  const Icon = link.icon;
                  const active = isLinkActive(link.href);
                  return <Link key={link.label} href={link.href} aria-current={active ? "page" : undefined} className={clsx("flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition", active ? "bg-blue-50 text-blue-800" : "text-slate-700 hover:bg-slate-50 hover:text-slate-950")} onClick={() => setOpenMobileMenu(false)}>
                    <span className={clsx("grid h-8 w-8 shrink-0 place-items-center rounded-lg", active ? "bg-white text-blue-700 shadow-sm" : "bg-slate-100 text-slate-500")}><Icon size={16} strokeWidth={1.9} /></span>{link.label}<ArrowUpRight size={14} className="ml-auto text-slate-300" />
                  </Link>;
                })}</div>
              </>}
              <p className="px-2 pb-2 pt-5 text-[10px] font-bold uppercase tracking-[.16em] text-slate-400">{isCustomer ? "Explore" : "Explore Entapp"}</p>
              <div className="space-y-1">{(isCustomer ? exploreLinks : navLinks).map((link) => {
                const Icon = link.icon;
                const active = isLinkActive(link.href);
                return <Link key={link.label} href={link.href} aria-current={active ? "page" : undefined} className={clsx("flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-medium transition", active ? "bg-blue-50 text-blue-800" : "text-slate-700 hover:bg-slate-50 hover:text-slate-950")} onClick={() => setOpenMobileMenu(false)}>
                  <span className={clsx("grid h-9 w-9 shrink-0 place-items-center rounded-lg", active ? "bg-white text-blue-700 shadow-sm" : "bg-slate-100 text-slate-500")}><Icon size={17} strokeWidth={1.9} /></span>{link.label}<ArrowUpRight size={15} className="ml-auto text-slate-300" />
                </Link>;
              })}</div>
            </div>

            <div className="space-y-2 border-t border-slate-100 bg-slate-50/70 p-4">
              {isLoggedIn ? <>
                {dashboardLink && <Link href={dashboardLink} onClick={() => setOpenMobileMenu(false)} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#064db7] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800">Go to Dashboard<LayoutDashboard size={16} /></Link>}
                <button onClick={handleLogout} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"><LogOut size={16} />Log out</button>
              </> : <>
                <button onClick={handleLogin} className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Log in</button>
                <button onClick={handleSignup} className="min-h-11 w-full rounded-xl bg-[#064db7] px-4 text-sm font-semibold text-white shadow-sm hover:bg-blue-800">Create an account</button>
              </>}
            </div>
          </aside>
        </div>
      )}
    </nav>
  );
}
