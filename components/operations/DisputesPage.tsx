"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { money } from "@/lib/operations";
import { useOperationListQuery, useOperationRecordQuery, useOperationMutationMutation } from "@/redux/services/operationsApi";
import { ApiError, buttonClass, fieldClass, Message, Workspace } from "./Workspace";
import { InlineLoader } from "./LoadingSkeleton";
import CustomerSupportLauncher from "./CustomerSupportLauncher";

export default function DisputesPage({ role }: { role: "admin" | "customer" | "provider" }) {
  const { userId, user } = useCurrentUser();
  const expectedUserType = role === "admin" ? "ADMIN" : role === "provider" ? "SERVICE_PROVIDER" : "CUSTOMER";
  const ready = Boolean(userId && user?.userType === expectedUserType);
  const list = useOperationListQuery({ resource: "/disputes", params: role === "customer" ? { userId } : {} }, { skip: !ready, pollingInterval: role === "provider" ? 30000 : 0 });
  const invoices = useOperationListQuery({ resource: "/invoice", params: { userId } }, { skip: !ready || role !== "customer" });
  const refunds = useOperationListQuery({ resource: "/refunds", params: { customerId: userId } }, { skip: !ready || role !== "customer" });
  const [invoiceId, setInvoiceId] = useState("");
  const [paymentId, setPaymentId] = useState("");
  const [refundId, setRefundId] = useState("");
  const [disputeType, setDisputeType] = useState<"payment" | "refund">("payment");
  const [reason, setReason] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<unknown>();
  const [message, setMessage] = useState("");
  const invoice = useOperationRecordQuery(`/invoice/${encodeURIComponent(invoiceId)}`, { skip: !invoiceId || !ready || role !== "customer" });
  const payments = invoice.data?.userId === userId && Array.isArray(invoice.data.payments)
    ? invoice.data.payments.filter((row: any) => row.status === "COMPLETED" || row.status === "REFUNDED")
    : [];
  const [mutate, action] = useOperationMutationMutation();

  function invoiceOptionLabel(row: any) {
    const items = Array.isArray(row.items) ? row.items : [];
    const itemNames = items
      .filter((item: any) => item && typeof item.item === "string" && item.item.trim() && item.item.toLowerCase() !== "service charge")
      .map((item: any) => item.item.trim());
    const name = itemNames[0] || row.note?.trim() || "Service booking";
    const amount = money(row.amountDue, row.currency || "NGN");
    const date = row.createdAt
      ? new Date(row.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
      : "";
    const reference = row.reference ? `Ref ${row.reference}` : "";
    return [name, amount, date, reference].filter(Boolean).join(" · ");
  }

  useEffect(() => {
    const requestedInvoiceId = new URLSearchParams(window.location.search).get("invoiceId");
    if (requestedInvoiceId) setInvoiceId(requestedInvoiceId);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    setMessage("");
    try {
      if (disputeType === "refund") {
        if (!refunds.data?.some(row => row.id === refundId && row.customerId === userId && row.status === "DECLINED")) throw new Error("Select one of your declined refund requests.");
      } else if (invoice.data?.userId !== userId || !payments.some((payment: { id: string }) => payment.id === paymentId)) throw new Error("Select one of your settled service payments.");
      await mutate({ url: "/disputes", method: "POST", body: { userId, ...(disputeType === "refund" ? { refundId } : { paymentId, serviceRequestId: invoice.data?.bookingId || undefined }), reason: reason.trim(), attachments, status: "OPEN" } }).unwrap();
      setReason("");
      setAttachments([]);
      setRefundId("");
      setMessage("Your dispute has been submitted for review.");
      list.refetch();
    } catch (caught) { setError(caught); }
  }

  async function uploadEvidence(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true); setError(undefined);
    try {
      const form = new FormData();
      Array.from(files).slice(0, 5).forEach(file => form.append("files", file));
      const uploaded = await mutate({ url: "/messages/attachments", method: "POST", body: form }).unwrap();
      setAttachments(current => [...current, ...(uploaded.attachments || [])].slice(0, 5));
    } catch (caught) { setError(caught); } finally { setUploading(false); }
  }

  return <Workspace role={role} title="Payment disputes">
    {role === "provider" && <p className="mb-5 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900">Customer disputes connected to your bookings appear here. When escrow is enabled, an open dispute pauses release of the related funds while the case is reviewed.</p>}
    {role === "customer" && <form onSubmit={submit} className="mb-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div><h2 className="text-xl font-semibold">Raise a payment dispute</h2><p className="mt-1 text-sm text-slate-600">An admin will review your case and the provider will be notified. If escrow is enabled, the related funds stay on hold while the dispute is open.</p></div>
      <label className="block">What are you disputing?<select className={fieldClass} value={disputeType} onChange={event => { setDisputeType(event.target.value as "payment" | "refund"); setInvoiceId(""); setPaymentId(""); setRefundId(""); }}><option value="payment">A service payment</option><option value="refund">A declined refund</option></select></label>
      {disputeType === "refund" ? <label className="block">Declined refund{refunds.isFetching && <span className="ml-3 align-middle"><InlineLoader label="Loading declined refunds" /></span>}<select className={fieldClass} required value={refundId} disabled={refunds.isFetching} onChange={event => setRefundId(event.target.value)}><option value="">{refunds.isFetching ? "Loading declined refunds…" : "Select a declined refund"}</option>{refunds.data?.filter(row => row.customerId === userId && row.status === "DECLINED").map(row => <option key={row.id} value={row.id}>{row.payment?.reference || row.paymentId || row.id} · {money(row.refundAmount, row.payment?.currency || "NGN")}</option>)}</select></label> : <>
      {invoices.error && <ApiError error={invoices.error} retry={invoices.refetch} />}
      <label className="block">Invoice{invoices.isFetching && <span className="ml-3 align-middle"><InlineLoader label="Loading invoices" /></span>}<select className={fieldClass} value={invoiceId} required disabled={invoices.isFetching} aria-busy={invoices.isFetching} onChange={event => { setInvoiceId(event.target.value); setPaymentId(""); }}><option value="">{invoices.isFetching ? "Loading invoices…" : "Select an invoice"}</option>{invoices.data?.filter(row => row.userId === userId).map(row => <option key={row.id} value={row.id}>{invoiceOptionLabel(row)}</option>)}</select></label>
      {invoice.error && <ApiError error={invoice.error} retry={invoice.refetch} />}
      <label className="block">Payment{invoice.isFetching && invoiceId && <span className="ml-3 align-middle"><InlineLoader label="Loading payments" /></span>}<select className={fieldClass} required value={paymentId} disabled={!invoiceId || invoice.isFetching} aria-busy={invoice.isFetching} onChange={event => setPaymentId(event.target.value)}><option value="">{!invoiceId ? "Select an invoice first" : invoice.isFetching ? "Loading payments…" : "Select a settled payment"}</option>{payments.map((row: any) => <option value={row.id} key={row.id}>{row.reference || row.id} · {money(row.amount, row.currency)}</option>)}</select></label>
      {invoiceId && !invoice.isFetching && !payments.length && <Message>No settled payment was returned for this invoice.</Message>}
      </>}
      <label className="block">What happened?<textarea required minLength={10} maxLength={3000} className={fieldClass} value={reason} onChange={event => setReason(event.target.value)} /></label>
      <div><label className={`${buttonClass} inline-flex cursor-pointer items-center`}>Add photos<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={event => { void uploadEvidence(event.target.files); event.currentTarget.value = ""; }} /></label><span className="ml-3 text-xs text-slate-500">Up to 5 images, 5 MB each</span>{attachments.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{attachments.map(url => <span key={url} className="relative"><img src={url} alt="Selected evidence" className="h-16 w-16 rounded-lg object-cover"/><button type="button" onClick={() => setAttachments(current => current.filter(item => item !== url))} className="absolute -right-1 -top-1 rounded-full bg-red-600 px-1 text-xs text-white">×</button></span>)}</div>}</div>
      {message && <Message>{message}</Message>}{Boolean(error) && <ApiError error={error} />}
      <button className={buttonClass} disabled={action.isLoading || uploading || (disputeType === "refund" ? !refundId : !payments.length)}>{action.isLoading ? "Submitting…" : uploading ? "Uploading…" : "Submit dispute"}</button>
    </form>}
    {list.isFetching && <Message>Loading disputes…</Message>}{list.error && <ApiError error={list.error} retry={list.refetch} />}
    {!list.isFetching && !list.error && !list.data?.length && <Message>No disputes found.</Message>}
    <div className="grid gap-4 lg:grid-cols-2">{list.data?.map(row => <article key={row.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Payment dispute</p><h2 className="mt-1 text-lg font-semibold text-slate-900">{row.eventName || "Service booking"}</h2><p className="mt-1 text-xs text-slate-500">{row.bookingReference ? `Booking ${row.bookingReference}` : `Case ${String(row.id).slice(0, 8)}`}</p></div><div className="flex flex-col items-end gap-1"><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${row.status === "OPEN" ? "bg-amber-50 text-amber-700" : row.status === "RESOLVED" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{row.status}</span><time className="text-xs text-slate-500">{row.createdAt ? new Date(row.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : ""}</time></div></div>
      <div className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-3 text-sm sm:grid-cols-2"><div><p className="text-xs text-slate-500">Amount involved</p><p className="font-semibold text-slate-900">{money(row.amountInvolved ?? row.payment?.amount, row.currency || row.payment?.currency || "NGN")}</p></div><div><p className="text-xs text-slate-500">{role === "provider" ? "Customer" : "Provider"}</p><p className="font-medium text-slate-800">{role === "provider" ? row.customerName || "Customer" : row.providerName || "Provider details unavailable"}</p>{role !== "provider" && row.providerId && !row.providerName && <p className="break-all text-xs text-slate-500">{row.providerId}</p>}</div></div>
      <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-700">{row.reason}</p>{Array.isArray(row.attachments) && row.attachments.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{row.attachments.map((url: string) => <img key={url} src={url} alt="Dispute evidence" className="h-24 w-24 rounded-lg object-cover" loading="lazy" />)}</div>}
      <div className="mt-3 rounded-xl border border-slate-100 p-3 text-xs text-slate-600">Payment: {row.payment?.reference || row.paymentId || "—"}{row.invoiceReference ? ` · Invoice: ${row.invoiceReference}` : ""}</div>
      {row.adminNote && <p className="mt-3 rounded-xl border border-blue-100 bg-blue-50/50 p-3 text-sm text-slate-700">Resolution note: {row.adminNote}</p>}
      {row.providerResponse && <p className="mt-3 rounded-xl border border-amber-100 bg-amber-50/60 p-3 text-sm text-slate-700"><span className="font-semibold">Provider response:</span> {row.providerResponse}</p>}
      {role === "provider" && row.status === "OPEN" && <ProviderDisputeResponse id={row.id} />}
      {role === "admin" && row.status === "OPEN" && <DisputeResolution id={row.id} maxAmount={Number(row.amountInvolved ?? row.payment?.amount ?? 0)} />}
    </article>)}</div>
    {role === "customer" && <CustomerSupportLauncher />}
  </Workspace>;
}

function ProviderDisputeResponse({ id }: { id: string }) {
  const [response, setResponse] = useState("");
  const [error, setError] = useState<unknown>();
  const [message, setMessage] = useState("");
  const [mutate, action] = useOperationMutationMutation();
  return <form className="mt-4 space-y-3 border-t pt-4" onSubmit={async event => {
    event.preventDefault(); setError(undefined); setMessage("");
    try {
      await mutate({ url: `/disputes/${id}/respond`, method: "POST", body: { response: response.trim() } }).unwrap();
      setResponse(""); setMessage("Your response was added to the case.");
    } catch (caught) { setError(caught); }
  }}>
    <label className="block text-sm font-medium">Your response<textarea className={fieldClass} required minLength={5} maxLength={3000} value={response} onChange={event => setResponse(event.target.value)} placeholder="Share your account of what happened and any resolution you offered." /></label>
    {message && <Message>{message}</Message>}{Boolean(error) && <ApiError error={error} />}
    <button className={buttonClass} disabled={action.isLoading}>{action.isLoading ? "Sending…" : "Send response"}</button>
  </form>;
}

function DisputeResolution({ id, maxAmount }: { id: string; maxAmount: number }) {
  const [note, setNote] = useState("");
  const [refundAmount, setRefundAmount] = useState("0");
  const [error, setError] = useState<unknown>();
  const [mutate, action] = useOperationMutationMutation();
  const [confirm, setConfirm] = useState(false);
  return <form className="mt-4 space-y-3 border-t pt-4" onSubmit={async event => {
    event.preventDefault();
    if (!confirm) { setConfirm(true); return; }
    setError(undefined);
    try {
      await mutate({ url: `/disputes/${id}/resolve`, method: "POST", body: { adminNote: note.trim(), refundAmount: Number(refundAmount) } }).unwrap();
      setConfirm(false);
    } catch (caught) { setError(caught); }
  }}>
    <h3 className="font-semibold">Review and resolve</h3>
    <label className="block">Refund amount (0 closes without a refund)<input className={fieldClass} type="number" min="0" max={maxAmount || undefined} step="0.01" required value={refundAmount} onChange={event => { setRefundAmount(event.target.value); setConfirm(false); }} /></label>
    <label className="block">Resolution note<textarea className={fieldClass} minLength={5} required maxLength={3000} value={note} onChange={event => { setNote(event.target.value); setConfirm(false); }} /></label>
    {confirm && <Message>Confirm this decision? A refund is sent through the original payment provider and stays open until that provider confirms it.</Message>}
    <button disabled={action.isLoading} className={buttonClass}>{action.isLoading ? "Saving…" : confirm ? "Confirm resolution" : "Review resolution"}</button>
    {Boolean(error) && <ApiError error={error} />}
  </form>;
}
