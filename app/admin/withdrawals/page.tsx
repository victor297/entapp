"use client";

import { useMemo, useState } from "react";
import { ApiError, buttonClass, Message, Workspace } from "@/components/operations/Workspace";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { money, type ApiRecord } from "@/lib/operations";
import { useOperationListQuery, useOperationMutationMutation } from "@/redux/services/operationsApi";
import AppDialog from "@/components/ui/AppDialog";

export default function AdminWithdrawalsPage() {
  const { user, userId } = useCurrentUser();
  const allowed = Boolean(userId && user?.userType === "ADMIN");
  const list = useOperationListQuery({ resource: "/withdrawals" }, { skip: !allowed });
  const [mutate, action] = useOperationMutationMutation();
  const [error, setError] = useState<unknown>();
  const [revealed, setRevealed] = useState<string[]>([]);
  const [pendingStatus, setPendingStatus] = useState<{ id: string; status: string } | null>(null);
  const rows = useMemo(() => list.data ?? [], [list.data]);

  async function setStatus(id: string, status: string) {
    setError(undefined);
    try { await mutate({ url: `/withdrawals/${encodeURIComponent(id)}`, method: "PATCH", body: { status } }).unwrap(); }
    catch (caught) { setError(caught); }
  }

  function toggleReveal(id: string) {
    setRevealed(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]);
  }

  return <Workspace role="admin" title="Withdrawal requests">
    <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">Transfers are handled manually. Mark a request completed only after the bank transfer is confirmed. Marking a request failed returns the reserved amount to the provider wallet.</p>
    {list.isFetching && <Message>Loading withdrawal requests…</Message>}
    {list.error && <ApiError error={list.error} retry={list.refetch} />}
    {Boolean(error) && <ApiError error={error} />}
    {!list.isFetching && !list.error && !rows.length && <Message>No withdrawal requests.</Message>}
    <div className="space-y-4">{rows.map((row: ApiRecord) => {
      const details = row.bankDetails && typeof row.bankDetails === "object" ? row.bankDetails as Record<string, unknown> : {};
      const account = String(details.accountNumber ?? "");
      const show = revealed.includes(row.id);
      const status = String(row.status ?? "PENDING");
      return <article key={row.id} className="rounded-xl border bg-white p-5">
        <div className="flex flex-wrap justify-between gap-3"><div><h2 className="font-semibold">{row.reference || row.id}</h2><p className="text-sm text-gray-600">Provider: {row.userId} · {row.createdAt ? new Date(row.createdAt).toLocaleString("en-GB") : ""}</p></div><span className="rounded-full bg-gray-100 px-3 py-1 text-sm">{status}</span></div>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-gray-600">Amount</dt><dd className="font-semibold">{money(row.amount, row.currency)}</dd></div><div><dt className="text-gray-600">Account name</dt><dd>{String(details.accountName ?? "—")}</dd></div><div><dt className="text-gray-600">Bank</dt><dd>{String(details.bankName ?? "—")}</dd></div><div><dt className="text-gray-600">Account number</dt><dd>{show ? account || "—" : account ? `••••${account.slice(-4)}` : "—"} {account && <button className="ml-2 text-blue-800 underline" onClick={() => toggleReveal(row.id)}>{show ? "Hide" : "Reveal"}</button>}</dd></div></dl>
        <div className="mt-4 flex flex-wrap gap-3">{status === "PENDING" && <button className={buttonClass} disabled={action.isLoading} onClick={() => setStatus(row.id, "PROCESSING")}>Start processing</button>}{status === "PROCESSING" && <><button className={buttonClass} disabled={action.isLoading} onClick={() => setPendingStatus({ id: row.id, status: "COMPLETED" })}>Mark transferred</button><button className="rounded-lg border border-red-700 px-4 py-2.5 text-red-800" disabled={action.isLoading} onClick={() => setPendingStatus({ id: row.id, status: "FAILED" })}>Fail and return funds</button></>}</div>
      </article>;
    })}</div>
    <AppDialog
      open={Boolean(pendingStatus)}
      title={pendingStatus?.status === "FAILED" ? "Fail this payout?" : "Mark transfer as completed?"}
      message={pendingStatus?.status === "FAILED" ? "This marks the payout as failed and returns the reserved funds to the provider wallet." : "Confirm that the bank transfer has completed before marking this payout as transferred."}
      confirmLabel={pendingStatus?.status === "FAILED" ? "Fail payout" : "Mark transferred"}
      cancelLabel="Cancel"
      tone={pendingStatus?.status === "FAILED" ? "danger" : "info"}
      onConfirm={async () => {
        if (!pendingStatus) return;
        await setStatus(pendingStatus.id, pendingStatus.status);
        setPendingStatus(null);
      }}
      onClose={() => setPendingStatus(null)}
      busy={action.isLoading}
    />
  </Workspace>;
}
