"use client";

import { useMemo } from "react";
import { useGetCountriesQuery, useGetStatesQuery } from "@/redux/services/eventsApi";
import SearchableSelect from "@/components/ui/SearchableSelect";

interface CountryStateFieldsProps {
  country: string;
  state: string;
  onCountryChange: (country: string) => void;
  onStateChange: (state: string) => void;
  countryId?: string;
  stateId?: string;
}

export default function CountryStateFields({
  country,
  state,
  onCountryChange,
  onStateChange,
  countryId = "country",
  stateId = "state",
}: CountryStateFieldsProps) {
  const countriesQuery = useGetCountriesQuery({ limit: 500, offset: 0 });
  const countries = useMemo(
    () => (countriesQuery.data?.docs ?? []).filter((row) => !row.deletedAt),
    [countriesQuery.data],
  );
  const selectedCountry = countries.find(
    (row) => row.name.toLocaleLowerCase() === country.toLocaleLowerCase(),
  );
  const statesQuery = useGetStatesQuery(
    { limit: 1000, offset: 0, countryId: selectedCountry?.id },
    { skip: !selectedCountry },
  );
  const states = useMemo(
    () => (statesQuery.data?.docs ?? []).filter((row) => !row.deletedAt),
    [statesQuery.data],
  );

  return (
    <>
      <label className="block text-sm font-medium text-slate-800">
        Country
        <div className="mt-1">
          <SearchableSelect
            id={countryId}
            value={country}
            options={countries.map((row) => ({ value: row.name, label: row.name }))}
            onChange={(value) => {
              onCountryChange(value);
              onStateChange("");
            }}
            placeholder="Search and select a country"
            loading={countriesQuery.isFetching}
            disabled={countriesQuery.isError}
            emptyMessage="No countries found."
          />
        </div>
        {countriesQuery.isError && <span className="mt-1 block text-xs font-normal text-red-600">Could not load countries. Refresh and try again.</span>}
      </label>
      <label className="block text-sm font-medium text-slate-800">
        State / Province
        <div className="mt-1">
          <SearchableSelect
            id={stateId}
            value={state}
            options={states.map((row) => ({ value: row.name, label: row.name }))}
            onChange={onStateChange}
            placeholder={selectedCountry ? "Search and select a state" : "Select a country first"}
            loading={statesQuery.isFetching}
            disabled={!selectedCountry || statesQuery.isError}
            emptyMessage="No states found for this country."
          />
        </div>
        {statesQuery.isError && <span className="mt-1 block text-xs font-normal text-red-600">Could not load states. Refresh and try again.</span>}
      </label>
    </>
  );
}
