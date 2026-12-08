import Link from "next/link";
import ListingImage from "./ListingImage";
import BookmarkButton from "./BookmarkButton";
import type { BookmarkServiceType } from "@/redux/services/bookmarksApi";

interface CardProps {
  name: string;
  imageSrc?: string | null;
  href?: string;
  listingId?: string;
  serviceType?: BookmarkServiceType;
  label: string;
  title: string;
  location: string;
  rating?: number;
  pricingPerSlot?: number;
  priceLabel?: string;
  discountPercentage?: number;
  depositPercentage?: number;
  eventTypes?: string[];
  sittingCapacity?: number;
}

const Card: React.FC<CardProps> = ({
  imageSrc,
  label,
  title,
  location,
  rating,
  name,
  pricingPerSlot,
  priceLabel = "Pricing per slot:",
  discountPercentage,
  depositPercentage,
  eventTypes,
  sittingCapacity,
  href,
  listingId,
  serviceType,
}) => {
  return (
    <article className="relative group min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_28px_rgba(15,35,65,.07)] transition-all duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl">
      {href && <Link href={href} aria-label={`View ${name}`} className="absolute inset-0 z-10 focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-blue-700 rounded-2xl" />}
      {listingId && serviceType && <BookmarkButton listingId={listingId} serviceType={serviceType} className="absolute right-3 top-3" />}
      {/* Top Image with Label */}
      <div className="relative">
        {label && (
          <div className="absolute top-4 left-4">
              <span className="rounded-full bg-[#0b2447] px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white shadow-sm">
              {label}
            </span>
          </div>
        )}
        <ListingImage
          src={imageSrc}
          alt={title}
          width={400}
          height={250}
          className="h-52 w-full object-cover transition-transform duration-300 group-hover:scale-105"
          unoptimized
        />
      </div>

      {/* Card Content */}
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="line-clamp-1 text-lg font-semibold tracking-tight text-slate-950">
              {name}
            </h3>
            <p className="mt-1 line-clamp-1 text-sm text-slate-500">{title}</p>
          </div>
          {rating !== undefined && (
            <div className="flex items-center space-x-0.5 ml-4 flex-shrink-0">
              {[...Array(5)].map((_, i) => (
                <svg
                  key={i}
                  className={`w-4 h-4 ${
                    i < rating ? "text-yellow-400" : "text-gray-300"
                  } fill-current`}
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                >
                  <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
                </svg>
              ))}
            </div>
          )}
        </div>
        <p className="mt-1 text-xs text-slate-500">{location}</p>

        {/* Event Types */}
        {eventTypes && eventTypes.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {eventTypes.slice(0, 3).map((type) => (
              <span
                key={type}
                className="px-2 py-0.5 bg-blue-50 text-blue-700 text-xs font-medium rounded-full border border-blue-100"
              >
                {type}
              </span>
            ))}
            {eventTypes.length > 3 && (
              <span className="px-2 py-0.5 bg-gray-100 text-gray-500 text-xs font-medium rounded-full">
                +{eventTypes.length - 3}
              </span>
            )}
          </div>
        )}

        <hr className="my-4 border-slate-100" />

        {/* Breakdown Section */}
        <div className="space-y-2 text-sm">
          {sittingCapacity !== undefined && (
            <div className="flex justify-between items-center text-gray-700">
              <span className="font-medium">Sitting capacity:</span>
              <span className="font-semibold text-gray-900">
                {sittingCapacity.toLocaleString("en-NG")} guests
              </span>
            </div>
          )}
          {pricingPerSlot !== undefined && (
            <div className="flex justify-between items-center text-gray-700">
              <span className="font-medium">{priceLabel}</span>
              <span className="font-semibold text-gray-900">
                ₦{pricingPerSlot.toLocaleString("en-NG")}
              </span>
            </div>
          )}
          {discountPercentage !== undefined && discountPercentage > 0 && (
            <div className="flex justify-between items-center text-gray-700">
              <span className="font-medium">Discount:</span>
              <span className="font-semibold text-green-600">
                {discountPercentage}%
              </span>
            </div>
          )}
          {depositPercentage !== undefined && (
            <div className="flex justify-between items-center text-gray-700">
              <span className="font-medium">(%) Deposit percentage:</span>
              <span className="font-semibold text-gray-900">
                {depositPercentage}%
              </span>
            </div>
          )}
        </div>
      </div>
    </article>
  );
};

export default Card;
