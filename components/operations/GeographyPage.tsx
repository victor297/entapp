"use client";

import { useState } from "react";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useOperationListQuery, useOperationMutationMutation } from "@/redux/services/operationsApi";
import { type ApiRecord } from "@/lib/operations";
import SearchableSelect from "@/components/ui/SearchableSelect";
import { Workspace, Message, ApiError, fieldClass, buttonClass } from "./Workspace";

const countryFields = ["name", "code", "currency", "currencyCode", "currencySymbol"];
const stateFields = ["name", "code"];

export default function GeographyPage() {
  const { user } = useCurrentUser();
  const [kind, setKind] = useState<"country" | "state">("country");
  const [search, setSearch] = useState("");
  const [countryId, setCountryId] = useState("");
  const [edit, setEdit] = useState<Partial<ApiRecord> | null>(null);
  const [remove, setRemove] = useState<ApiRecord | null>(null);
  const [error, setError] = useState<unknown>();
  const [notice, setNotice] = useState("");
  const [mutate, action] = useOperationMutationMutation();

  const countries = useOperationListQuery({ resource: "/admin/country" }, { skip: user?.userType !== "ADMIN" });
  const result = useOperationListQuery(
    { resource: `/admin/${kind}`, params: kind === "state" && countryId ? { countryId } : {} },
    { skip: user?.userType !== "ADMIN" },
  );
  const activeCountries = (countries.data || []).filter((row) => !row.deletedAt);
  const rows = (result.data || []).filter((row) => !row.deletedAt && [row.name, row.code, row.currencyCode].join(" ").toLowerCase().includes(search.toLowerCase()));

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    setNotice("");
    if (!edit) return;
    const form = new FormData(event.currentTarget);
    const keys = kind === "country" ? countryFields : [...stateFields, "countryId"];
    const body = Object.fromEntries(keys.map((key) => [key, String(form.get(key) || "")]));
    if (kind === "state" && !body.countryId) {
      setError("Select a country for this state.");
      return;
    }
    try {
      await mutate({ url: `/admin/${kind}${edit.id ? `/${edit.id}` : ""}`, method: edit.id ? "PATCH" : "POST", body }).unwrap();
      setEdit(null);
      setNotice("Geography changes saved.");
    } catch (caught) {
      setError(caught);
    }
  }

  return (
    <Workspace role="admin" title="Countries and states">
      <div className="mb-5 flex flex-wrap gap-3">
        <button className={buttonClass} onClick={() => { setKind("country"); setEdit(null); }}>Countries</button>
        <button className={buttonClass} onClick={() => { setKind("state"); setEdit(null); }}>States</button>
        <button className={buttonClass} onClick={() => setEdit({})}>Add {kind}</button>
      </div>

      <div className="mb-5 grid gap-4 sm:grid-cols-2">
        <label>Search<input className={fieldClass} type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        {kind === "state" && (
          <label>Country
            <div className="mt-1">
              <SearchableSelect
                value={countryId}
                options={[{ value: "", label: "All countries" }, ...activeCountries.map((row) => ({ value: row.id, label: row.name }))]}
                onChange={setCountryId}
                placeholder="Search countries"
              />
            </div>
          </label>
        )}
      </div>

      {notice && <Message>{notice}</Message>}
      {typeof error === "string" ? <Message error>{error}</Message> : Boolean(error) && <ApiError error={error} />}
      {result.isFetching && <Message>Loading geography…</Message>}
      {result.error && <ApiError error={result.error} retry={result.refetch} />}

      {edit && (
        <form key={`${kind}:${edit.id}`} className="mb-6 grid gap-4 rounded-xl border bg-white p-6 sm:grid-cols-2" onSubmit={save}>
          {(kind === "country" ? countryFields : stateFields).map((key) => (
            <label className="capitalize" key={key}>{key}<input className={fieldClass} name={key} required defaultValue={edit[key] || ""} /></label>
          ))}
          {kind === "state" && (
            <label>Country
              <div className="mt-1">
                <SearchableSelect
                  name="countryId"
                  value={String(edit.countryId || countryId)}
                  options={activeCountries.map((row) => ({ value: row.id, label: row.name }))}
                  onChange={(value) => setEdit((current) => current ? { ...current, countryId: value } : current)}
                  placeholder="Search and select a country"
                />
              </div>
            </label>
          )}
          <div className="flex gap-4">
            <button className={buttonClass} disabled={action.isLoading}>Save</button>
            <button type="button" onClick={() => setEdit(null)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {rows.map((row) => (
          <article className="flex items-center justify-between gap-4 rounded-xl border bg-white p-4" key={row.id}>
            <div><h2 className="font-semibold">{row.name}</h2><p>{row.code} {row.currencyCode ? `· ${row.currencyCode}` : ""}</p></div>
            <div className="flex gap-4"><button className="text-blue-800 underline" onClick={() => setEdit(row)}>Edit</button><button className="text-red-800 underline" onClick={() => setRemove(row)}>Remove</button></div>
          </article>
        ))}
      </div>
      {!result.isFetching && !result.error && !rows.length && <Message>No locations match this search.</Message>}
      <Message>City management and location activation controls are not available yet.</Message>

      {remove && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-w-md rounded-xl bg-white p-6">
            <h2 className="text-xl font-semibold">Remove {remove.name}?</h2>
            <p className="my-4">The record will be retained and removed from active lists.</p>
            <button className={buttonClass} disabled={action.isLoading} onClick={async () => { setNotice(""); setError(undefined); try { await mutate({ url: `/admin/${kind}/${remove.id}`, method: "POST" }).unwrap(); setRemove(null); setNotice("Location removed from active lists."); } catch (caught) { setError(caught); } }}>Confirm removal</button>
            <button className="ml-5" onClick={() => setRemove(null)}>Cancel</button>
          </div>
        </div>
      )}
    </Workspace>
  );
}
