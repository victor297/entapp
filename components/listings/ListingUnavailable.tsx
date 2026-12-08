"use client";

import Link from "next/link";

export default function ListingUnavailable({
  title,
  browseHref,
  browseLabel,
}: {
  title: string;
  browseHref: string;
  browseLabel: string;
}) {
  return (
    <main className="mx-auto flex min-h-[55vh] max-w-3xl flex-col items-start justify-center px-5 py-16">
      <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">Temporarily unavailable</p>
      <h1 className="mt-2 text-2xl font-bold text-slate-950">{title}</h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600">
        We couldn&apos;t reach the listings service. Please check your connection and try again.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
        >
          Try again
        </button>
        <Link href={browseHref} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          {browseLabel}
        </Link>
      </div>
    </main>
  );
}
