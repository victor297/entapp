"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import SearchableSelect from "@/components/ui/SearchableSelect";
import type { State } from "@/redux/services/eventsApi";
import { EVENT_TYPES, VENUE_AMENITIES, readableFilter, type ListingFilters } from "@/lib/listing-filters";

const fieldClass = "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600";

interface Props {
  action: string;
  filters: ListingFilters;
  states: State[];
  category?: "EVENTCENTERS" | "CATERING";
  locationsUnavailable?: boolean;
}

export default function PublicListingFilters({ action, filters, states, category, locationsUnavailable }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(filters.location);
  const venueFilters = category !== "CATERING" && (category === "EVENTCENTERS" || filters.category !== "CATERING");
  const knownLocation = states.some((state) => state.id === filters.location);
  const activeFilterCount = [
    !category && filters.category !== "all",
    filters.location,
    filters.city,
    filters.maxPrice,
    filters.minCapacity,
    filters.eventTypes.length > 0,
    filters.amenities.length > 0,
  ].filter(Boolean).length;
  return (
    <form action={action} method="get" className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:space-y-5 sm:p-5">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-base font-semibold text-gray-900 sm:text-lg">Find a listing</h2>
        <Link href={action} className="text-sm font-medium text-blue-700 hover:underline">Reset</Link>
      </div>
      <label className="block text-sm font-medium text-gray-700">
        Search listings
        <input type="search" name="search" maxLength={200} defaultValue={filters.search} placeholder={category === "CATERING" ? "Name or service description" : "Name, venue or description"} className={fieldClass} />
      </label>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls="public-listing-extra-filters"
        onClick={() => setExpanded((value) => !value)}
        className="flex min-h-11 w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 md:hidden"
      >
        <span className="inline-flex items-center gap-2"><SlidersHorizontal size={16} />More filters{activeFilterCount > 0 && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-800">{activeFilterCount} active</span>}</span>
        <ChevronDown size={17} className={`transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>
      <div id="public-listing-extra-filters" className={`${expanded ? "space-y-5" : "hidden"} md:block md:space-y-5`}>
      {!category && (
        <label className="block text-sm font-medium text-gray-700">
          Category
          <select name="category" defaultValue={filters.category} className={fieldClass}>
            <option value="all">All services</option>
            <option value="EVENTCENTERS">Event centers</option>
            <option value="CATERING">Catering services</option>
          </select>
        </label>
      )}
      <label className="block text-sm font-medium text-gray-700">
        State / location
        <div className="mt-1">
          <SearchableSelect
            name="location"
            value={selectedLocation}
            options={[
              { value: "", label: "All locations" },
              ...(filters.location && !knownLocation
                ? [{ value: filters.location, label: filters.stateName || "Selected location" }]
                : []),
              ...states.map((state) => ({ value: state.id, label: `${state.name} (${state.code})` })),
            ]}
            onChange={setSelectedLocation}
            placeholder="Search state or location"
          />
        </div>
      </label>
      {locationsUnavailable && <p className="text-xs text-amber-800">Location options are temporarily unavailable. You can still search by city.</p>}
      <label className="block text-sm font-medium text-gray-700">
        City
        <input name="city" maxLength={100} defaultValue={filters.city} placeholder="e.g. Lagos" className={fieldClass} />
      </label>
      {venueFilters && (
        <>
          {!category && <p className="text-xs text-gray-500">Price, capacity, event types and amenities below apply to event centers.</p>}
          <label className="block text-sm font-medium text-gray-700">
            Maximum venue price (₦ per slot)
            <input name="maxPrice" type="number" min="1" step="any" defaultValue={filters.maxPrice ?? ""} placeholder="Any price" className={fieldClass} />
          </label>
          <label className="block text-sm font-medium text-gray-700">
            Minimum seated capacity
            <input name="minCapacity" type="number" min="1" step="1" defaultValue={filters.minCapacity ?? ""} placeholder="Any capacity" className={fieldClass} />
          </label>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-gray-700">Event type (any selected)</legend>
            <div className="grid grid-cols-2 gap-2 text-sm text-gray-600">
              {EVENT_TYPES.map((type) => <label key={type} className="flex items-center gap-2"><input name="eventTypes" type="checkbox" value={type} defaultChecked={filters.eventTypes.includes(type)} className="accent-blue-700" />{readableFilter(type)}</label>)}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-gray-700">Amenities (any selected)</legend>
            <div className="space-y-2 text-sm text-gray-600">
              {VENUE_AMENITIES.map((amenity) => <label key={amenity} className="flex items-center gap-2"><input name="amenities" type="checkbox" value={amenity} defaultChecked={filters.amenities.includes(amenity)} className="accent-blue-700" />{readableFilter(amenity)}</label>)}
            </div>
          </fieldset>
        </>
      )}
      {category === "CATERING" && <p className="text-xs leading-5 text-gray-500">Search catering by name or description, then narrow results by city or state.</p>}
      <button type="submit" className="w-full rounded-lg bg-[#0047AB] px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-800">Apply filters</button>
      </div>
    </form>
  );
}
