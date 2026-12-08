"use client";
import Card from "@/components/ui/card";
import Link from "next/link";
import { EventCentersResponse, useGetEventCentersQuery } from "@/redux/services/eventsApi";
import CardSkeleton from "@/components/ui/card-skeleton";

interface FeaturedProps {
  heading: string;
  searchResults?: EventCentersResponse;
}

export default function FeaturedVenues({ heading }: FeaturedProps) {
  const { data, isLoading, error } = useGetEventCentersQuery({
    limit: 3,
    offset: 0,
  });

  const loadingSkeletons = (
    <div className="grid grid-cols-1 sm:md:grid-cols-3 gap-4">
      {[1, 2, 3].map((_, index) => (
        <CardSkeleton key={index} />
      ))}
    </div>
  );

  const errorDisplay = (
    <div className="grid grid-cols-1 sm:md:grid-cols-3 gap-4">
      <p className="text-red-600 text-center col-span-full">
        Error loading event centers. Please try again later.
      </p>
    </div>
  );

  const emptyDisplay = (
    <p className="text-gray-600 text-center">
      No event centers are available right now.
    </p>
  );

  // Map API data to the format expected by the Card component
  const featuredVenues =
    data?.data?.map((venue) => {
      return {
        id: venue.id,
        imageSrc: venue.images?.[0],
        label: venue.discountPercentage > 0 ? `DISCOUNT ${venue.discountPercentage}%` : "Featured",
        title: venue.description,
        location: `${venue.city}`,
        name: venue.name,
        pricingPerSlot: venue.pricingPerSlot,
        discountPercentage: venue.discountPercentage,
        depositPercentage: venue.depositPercentage,
        eventTypes: venue.eventTypes,
        sittingCapacity: venue.sittingCapacity,
      };
    }) ?? [];

  return (
    <section className="py-20 bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-30">
        <div className="flex flex-col sm:flex-row justify-between items-center mb-6 sm:mb-12">
          <div>
            <h2 className="text-xl sm:text-3xl font-bold mb-1 sm:mb-2 text-[#000000]">
              {heading}
            </h2>
            <p className="text-xs sm:text-base text-gray-600">
              Showcasing top-rated event centers
            </p>
          </div>
          <Link
            href="/event-center"
            className="px-3 py-1 text-xs sm:px-4 sm:py-2 sm:text-base bg-[#0047AB] hover:bg-blue-700 text-white rounded-md font-medium md:mt-0 mt-4"
          >
            View all services
          </Link>
        </div>

        {isLoading ? (
          loadingSkeletons
        ) : error ? (
          errorDisplay
        ) : !data?.data?.length ? (
          emptyDisplay
        ) : (
          <div className="grid grid-cols-1 sm:md:grid-cols-3 gap-4">
            {featuredVenues.map((venue) => (
                <Card
                  key={venue.id}
                  href={`/event-center/${venue.id}`}
                  listingId={venue.id}
                  serviceType="eventcenter"
                  imageSrc={venue.imageSrc}
                  label={venue.label}
                  title={venue.title}
                  location={venue.location}
                  name={venue.name}
                  pricingPerSlot={venue.pricingPerSlot}
                  discountPercentage={venue.discountPercentage}
                  depositPercentage={venue.depositPercentage}
                  eventTypes={venue.eventTypes}
                  sittingCapacity={venue.sittingCapacity}
                />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
