import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicCatering } from "@/lib/public-listings";
import { buildMetadata } from "@/lib/seo";
import CateringDetailsClient from "./CateringDetailsClient";
import ListingUnavailable from "@/components/listings/ListingUnavailable";

type DetailPageProps = { params: Promise<{ id: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: DetailPageProps): Promise<Metadata> {
  const { id } = await params;
  let listing;
  try {
    listing = await getPublicCatering(id);
  } catch {
    return buildMetadata({
      title: "Catering service temporarily unavailable",
      description: "Catering service details are temporarily unavailable. Please try again shortly.",
      path: `/cateringServices/${encodeURIComponent(id)}`,
    });
  }
  if (!listing) notFound();
  return buildMetadata({
    title: `${listing.name || listing.tagLine || "Catering service"}${listing.city ? ` in ${listing.city}` : ""}`,
    description: listing?.description || listing?.tagLine || "Discover catering services and menus for your next event.",
    path: `/cateringServices/${encodeURIComponent(id)}`,
    images: listing?.images,
    noIndex: !listing,
  });
}

export default async function CateringDetailPage({ params }: DetailPageProps) {
  const { id } = await params;
  let listing;
  try {
    listing = await getPublicCatering(id);
  } catch {
    return <ListingUnavailable title="Catering service details couldn’t load" browseHref="/cateringServices/allPost" browseLabel="Browse catering services" />;
  }
  if (!listing) notFound();
  return <CateringDetailsClient cateringService={listing} />;
}
