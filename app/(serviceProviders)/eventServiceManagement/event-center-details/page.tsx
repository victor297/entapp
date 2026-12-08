import { Suspense } from "react";
import EventCenterDetails from "./EventCenterDetails";
import { PageSkeleton } from "@/components/operations/LoadingSkeleton";

export default function EventCenterDetailsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <EventCenterDetails />
    </Suspense>
  );
}
