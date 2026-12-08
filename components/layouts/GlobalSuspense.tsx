"use client";

import { Suspense } from "react";
import { PageSkeleton } from "@/components/operations/LoadingSkeleton";

interface GlobalSuspenseProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

/**
 * Wraps children in a Suspense boundary to avoid
 * "useSearchParams() should be wrapped in a suspense boundary" errors.
 * Apply to the client route groups that use search params. Public listing
 * routes wait for their server data before headers are sent, including 404s.
 */
export default function GlobalSuspense({
  children,
  fallback = <PageSkeleton />,
}: GlobalSuspenseProps) {
  return <Suspense fallback={fallback}>{children}</Suspense>;
}
