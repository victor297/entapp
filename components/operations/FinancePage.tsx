"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ReceiptText, X } from "lucide-react";
import { createPortal } from "react-dom";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import {
  useOperationListQuery,
  useOperationRecordQuery,
  useOperationMutationMutation,
  useProviderInvoicesQuery,
} from "@/redux/services/operationsApi";
import {
  filterRecords,
  money,
  paymentStatus,
  type ApiRecord,
} from "@/lib/operations";
import PaymentModal from "@/components/ui/paymentModal";
import AppDialog from "@/components/ui/AppDialog";
import { PaymentReason } from "@/redux/services/book";
import { getApiError } from "@/hooks/getApiError";

import {
  Workspace,
  ApiError,
  Message,
  Pager,
  buttonClass,
  fieldClass,
} from "./Workspace";
import RecordFilters, { emptyFilters } from "./RecordFilters";
import {
  invoiceRemaining,
  isPaymentConfirmed,
  isInvoicePayable,
} from "@/lib/payment-status";

const customerWalletFundingEnabled =
  process.env.NEXT_PUBLIC_ENABLE_CUSTOMER_WALLET_FUNDING === "true";

export function InvoiceCheckout({ invoiceId, onClose }: { invoiceId: string; onClose?: () => void }) {
  const { userId, user } = useCurrentUser();
  const [open, setOpen] = useState(false);
  const [confirmWallet, setConfirmWallet] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<unknown>();
  const invoice = useOperationRecordQuery(
    `/invoice/${encodeURIComponent(invoiceId)}`,
    { skip: !userId || !user || !invoiceId },
  );
  const wallet = useOperationRecordQuery("/wallet", { skip: !userId || !user });
  const transactions = useOperationListQuery(
    { resource: "/wallet/transactions" },
    { skip: !userId || !user },
  );
  const [mutate, action] = useOperationMutationMutation();
  const row = invoice.data;
  const own = Boolean(row && row.userId === userId);
  const remaining = row ? invoiceRemaining(row, transactions.data || []) : 0;
  const walletEligible =
    own &&
    row &&
    isInvoicePayable(row) &&
    user?.userType === "CUSTOMER" &&
    row.bookingId &&
    wallet.data &&
    !wallet.error &&
    !wallet.isFetching &&
    wallet.data.currency === row.currency &&
    !transactions.error &&
    !transactions.isFetching &&
    Number(wallet.data.balance) >= remaining &&
    remaining > 0;
  async function verify() {
    setOpen(false);
    setError(undefined);
    setMessage("");
    const result = await invoice.refetch();
    if (result.error) {
      setError(result.error);
      return;
    }
    if (isPaymentConfirmed(result.data, userId))
      setMessage("Payment confirmed by the server.");
    else
      setMessage(
        "Payment has not been confirmed yet. Refresh the invoice in a moment.",
      );
  }
  async function payWallet() {
    setError(undefined);
    setMessage("");
    try {
      await mutate({
        url: "/wallet/pay-invoice",
        method: "POST",
        body: { userId, invoiceId },
      }).unwrap();
      setConfirmWallet(false);
      await verify();
      wallet.refetch();
      transactions.refetch();
    } catch (caught) {
      setError(caught);
    }
  }
  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_14px_38px_rgba(16,43,82,.09)] sm:p-6">
      <header className="mb-5 flex items-start justify-between gap-3 border-b border-slate-100 pb-4"><div><p className="text-[10px] font-bold uppercase tracking-[.15em] text-blue-700">Invoice summary</p><h2 id="invoice-payment-title" className="mt-1 text-lg font-semibold tracking-tight text-slate-950">Payment details</h2></div><div className="flex items-center gap-2"><span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"><ReceiptText size={18} /></span>{onClose && <button type="button" onClick={onClose} aria-label="Close invoice details" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"><X size={19} /></button>}</div></header>
      {invoice.isFetching && <Message>Loading invoice…</Message>}
      {invoice.error && (
        <ApiError error={invoice.error} retry={invoice.refetch} />
      )}
      {row && !own && (
        <Message error>This invoice does not belong to your account.</Message>
      )}
      {own && row && (
        <>
          <div className="mb-4 flex items-center justify-between gap-3"><span className="text-xs text-slate-500">Invoice {row.reference || String(row.id).slice(0, 10)}</span><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${["PAID", "OVER_PAID"].includes(String(row.status).toUpperCase()) ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{paymentStatus(row.status)}</span></div>
          <div className="rounded-2xl bg-slate-50 p-4"><div className="flex items-center justify-between gap-3 text-sm"><span className="text-slate-500">Invoice total</span><strong className="text-slate-900">{money(row.amountDue, row.currency)}</strong></div>
          {transactions.data && (
            <p>
              Outstanding on this invoice:{" "}
              <strong className="text-xl tracking-tight text-slate-950">{money(remaining, row.currency)}</strong>
            </p>
          )}
          {row.serviceChargeAmount !== undefined &&
            row.serviceChargeAmount !== null && (
              <p>
                Service fee included:{" "}
                {money(row.serviceChargeAmount, row.currency)}
              </p>
            )}
          </div><ul className="my-4 space-y-3">
            {Array.isArray(row.items) &&
              row.items.map(
                (item: { item: string; amount: number }, i: number) => (
                  <li className="flex justify-between gap-4 border-b border-slate-100 pb-3 text-sm last:border-0 last:pb-0" key={i}>
                    <span className="text-slate-600">{item.item}</span>
                    <span className="font-medium text-slate-900">{money(item.amount, row.currency)}</span>
                  </li>
                ),
              )}
          </ul>
          {row.status === "PARTIALLY_PAID" && transactions.error && (
            <Message error>
              We cannot verify the remaining amount right now. Retry before
              making another payment.
            </Message>
          )}
          {isInvoicePayable(row) && (
            <div className="mt-4 flex flex-col gap-2">
              <button
                className={buttonClass}
                disabled={
                  row.status === "PARTIALLY_PAID" ||
                  action.isLoading ||
                  invoice.isFetching ||
                  transactions.isFetching ||
                  Boolean(transactions.error) ||
                  remaining !== Number(row.amountDue) ||
                  remaining <= 0
                }
                onClick={() => setOpen(true)}
              >
                Pay securely / retry payment
              </button>
              {walletEligible && (
                <button
                  className={buttonClass}
                  disabled={action.isLoading || invoice.isFetching}
                  onClick={() => setConfirmWallet(true)}
                >
                  Pay {money(remaining, row.currency)} from wallet
                </button>
              )}
              <button className="min-h-10 rounded-xl px-3 text-sm font-semibold text-blue-800 transition hover:bg-blue-50" onClick={verify}>
                Refresh payment status
              </button>
            </div>
          )}
          {row.status === "PARTIALLY_PAID" && (
            <p className="mt-3 text-sm text-gray-600">
              Card top-ups for partially paid invoices need a backend
              remaining-amount checkout endpoint. You can use an eligible wallet
              balance.
            </p>
          )}
          {message && <Message>{message}</Message>}
          {Boolean(error) && <ApiError error={error} />}
          {confirmWallet && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="wallet-confirm"
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            >
              <div className="max-w-md rounded-xl bg-white p-6">
                <h3 id="wallet-confirm" className="text-xl font-semibold">
                  Confirm wallet payment
                </h3>
                <p className="my-4">
                  Pay {money(remaining, row.currency)} toward this invoice from
                  your wallet?
                </p>
                <div className="flex gap-4">
                  <button
                    disabled={action.isLoading}
                    className={buttonClass}
                    onClick={payWallet}
                  >
                    Confirm payment
                  </button>
                  <button
                    disabled={action.isLoading}
                    onClick={() => setConfirmWallet(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}
          {open && user && (
            <PaymentModal
              isOpen={open}
              onClose={() => setOpen(false)}
              amountDue={Number(row.amountDue)}
              invoiceId={row.id}
              userId={userId}
              userEmail={user.email}
              paymentReason={
                row.subscriptionId
                  ? PaymentReason.SUBSCRIPTION
                  : PaymentReason.SERVICEREQUEST
              }
              onPaymentSuccess={verify}
              onPaymentError={setMessage}
            />
          )}
        </>
      )}
    </section>
  );
}
export default function FinancePage({
  role,
  mode = "invoices",
  invoiceId,
}: {
  role: "admin" | "provider" | "customer";
  mode?: "wallet" | "ledger" | "payments" | "invoices";
  invoiceId?: string;
}) {
  const { userId, user } = useCurrentUser();
  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [selectedInvoice, setSelectedInvoice] = useState(invoiceId || "");
  const [walletFundingAmount, setWalletFundingAmount] = useState("");
  const [walletFundingOpen, setWalletFundingOpen] = useState(false);
  const [walletFundingMessage, setWalletFundingMessage] = useState("");
  useEffect(() => {
    if (!selectedInvoice || role !== "customer" || mode !== "invoices") return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedInvoice("");
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [selectedInvoice, role, mode]);
  const ready = Boolean(
    userId &&
    user?.userType ===
      (role === "admin"
        ? "ADMIN"
        : role === "provider"
          ? "SERVICE_PROVIDER"
          : "CUSTOMER"),
  );
  const resource =
    mode === "wallet"
      ? "/wallet/transactions"
      : mode === "ledger"
        ? "/wallet/platform-transactions"
        : mode === "payments"
          ? "/payment"
          : "/invoice";
  const list = useOperationListQuery(
    {
      resource,
      params: role !== "admin" && mode === "invoices" ? { userId } : {},
    },
    {
      skip:
        !ready ||
        (role === "provider" && mode === "invoices") ||
        (mode === "payments" && role !== "admin"),
    },
  );
  const provider = useProviderInvoicesQuery(userId, {
    skip: !ready || role !== "provider" || mode !== "invoices",
  });
  const wallet = useOperationRecordQuery("/wallet", {
    skip: !ready || mode !== "wallet",
  });
  const result = role === "provider" && mode === "invoices" ? provider : list;
  const rows = filterRecords(result.data || [], filters);
  const title =
    mode === "wallet"
      ? "Wallet and earnings"
      : mode === "ledger"
        ? "Platform revenue ledger"
        : mode === "payments"
          ? "Payments"
          : "Invoices";
  return (
    <Workspace role={role} title={title}>
      <nav aria-label="Finance sections" className="mb-6 flex flex-wrap gap-1 border-b border-slate-200">
        {role === "admin" ? (
          <>
            <Link className="rounded-t-xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-white hover:text-blue-800" href="/admin/payments">Payments</Link>
            <Link className={`rounded-t-xl px-4 py-3 text-sm font-semibold transition ${mode === "invoices" ? "border-b-2 border-blue-700 bg-white text-blue-800" : "text-slate-600 hover:bg-white hover:text-blue-800"}`} href="/admin/invoices">Invoices</Link>
            <Link className="rounded-t-xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-white hover:text-blue-800" href="/admin/revenue">Revenue ledger</Link>
            <Link className="rounded-t-xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-white hover:text-blue-800" href="/admin/disputes">Disputes</Link>
          </>
        ) : (
          <>
            <Link aria-current={mode === "invoices" ? "page" : undefined} className={`rounded-t-xl px-4 py-3 text-sm font-semibold transition ${mode === "invoices" ? "border-b-2 border-blue-700 bg-white text-blue-800" : "text-slate-600 hover:bg-white hover:text-blue-800"}`} href={`/${role}/invoices`}>Invoices</Link>
            {(role !== "customer" || customerWalletFundingEnabled) && (
              <Link className={`rounded-t-xl px-4 py-3 text-sm font-semibold transition ${mode === "wallet" ? "border-b-2 border-blue-700 bg-white text-blue-800" : "text-slate-600 hover:bg-white hover:text-blue-800"}`} href={`/${role}/wallet`}>Wallet</Link>
            )}
            {role === "customer" && (
              <Link className="rounded-t-xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-white hover:text-blue-800" href="/customer/disputes">Disputes</Link>
            )}
            <Link className="rounded-t-xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-white hover:text-blue-800" href={`/${role}/refunds`}>Refunds</Link>
          </>
        )}
      </nav>
      {mode === "wallet" && (
        <>
          {wallet.isFetching ? (
            <Message>Loading wallet…</Message>
          ) : wallet.error ? (
            <ApiError error={wallet.error} retry={wallet.refetch} />
          ) : wallet.data ? (
              <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <p className="text-sm text-gray-600">Available wallet balance</p>
              <strong className="text-3xl">
                {money(wallet.data.balance, wallet.data.currency)}
              </strong>
              {role === "customer" && customerWalletFundingEnabled && (
                <div className="mt-5 max-w-md border-t border-slate-100 pt-5">
                  <h2 className="text-base font-semibold text-slate-900">Add funds</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Add money to use toward eligible invoices on the platform.
                  </p>
                  <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                    <label className="sr-only" htmlFor="wallet-funding-amount">Amount to add</label>
                    <input
                      id="wallet-funding-amount"
                      type="number"
                      min="1"
                      step="1"
                      inputMode="decimal"
                      value={walletFundingAmount}
                      onChange={(event) => setWalletFundingAmount(event.target.value)}
                      placeholder={`Amount (${wallet.data.currency})`}
                      className="min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                    <button
                      type="button"
                      className={buttonClass}
                      disabled={!Number.isFinite(Number(walletFundingAmount)) || Number(walletFundingAmount) <= 0}
                      onClick={() => {
                        setWalletFundingMessage("");
                        setWalletFundingOpen(true);
                      }}
                    >
                      Continue to payment
                    </button>
                  </div>
                  {walletFundingMessage && <Message>{walletFundingMessage}</Message>}
                </div>
              )}
              <p className="mt-3 text-sm text-gray-600">
                Held funds are not returned separately by the wallet service.
              </p>
              {role === "provider" && (
                <Link
                  href="/provider/withdrawals"
                  className="mt-4 inline-block text-blue-800 underline"
                >
                  Withdrawal availability
                </Link>
              )}
            </div>
          ) : (
            <Message>No wallet was returned for this account.</Message>
          )}
        </>
      )}
      {mode === "wallet" && role === "customer" && walletFundingOpen && user && (
        <PaymentModal
          isOpen
          onClose={() => setWalletFundingOpen(false)}
          amountDue={Number(walletFundingAmount)}
          currency={wallet.data?.currency || "NGN"}
          userId={userId}
          userEmail={user.email}
          paymentReason={PaymentReason.WALLETFUNDING}
          onPaymentSuccess={() => {
            setWalletFundingOpen(false);
            setWalletFundingMessage("Payment confirmed. Refreshing your wallet balance…");
            void wallet.refetch();
          }}
          onPaymentError={setWalletFundingMessage}
        />
      )}
      <div className="space-y-4">
      <div className="min-w-0">
      <RecordFilters
        filters={filters}
        rows={result.data || []}
        listing={false}
        compactOnMobile={role === "customer"}
        statuses={[
          ...new Set(
            (result.data || []).map((row) =>
              String(row.status || row.type || ""),
            ),
          ),
        ].filter(Boolean)}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
      />
      {result.isFetching && <Message>Loading records…</Message>}
      {result.error ? (
        <ApiError error={result.error} retry={result.refetch} />
      ) : (
        <>
          {!result.isFetching && !rows.length && (
            <Message>No records match these filters.</Message>
          )}
          <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_26px_rgba(20,40,75,.045)]">
            <table className="w-full min-w-[1120px] text-left text-sm">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-[.12em] text-slate-500">
                <tr>
                  {[
                    "Reference",
                    "Date",
                    "Status / type",
                    "Amount",
                    "Description",
                    "",
                  ].map((text) => (
                    <th className="px-4 py-3 font-semibold" key={text}>
                      {text}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice((page - 1) * 12, page * 12).map((row) => (
                  <tr className="border-t border-slate-100 transition hover:bg-slate-50/70" key={row.id}>
                    <td className="px-4 py-4 font-semibold text-slate-900">{row.reference || row.id}</td>
                    <td className="px-4 py-4 text-slate-600">
                      {new Date(row.createdAt).toLocaleDateString("en-GB")}
                    </td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${["PAID", "OVER_PAID"].includes(String(row.status).toUpperCase()) ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{mode === "invoices"
                        ? paymentStatus(row.status)
                        : row.status || row.type}</span>
                    </td>
                    <td className="px-4 py-4 font-semibold text-slate-900">
                      {money(
                        row.amountDue ?? row.amount,
                        row.currency || wallet.data?.currency,
                      )}
                    </td>
                    <td className="px-4 py-4 text-slate-600">
                      {row.description ||
                        row.reason ||
                        row.note ||
                        (row.bookingId ? `Booking ${String(row.bookingId).slice(0, 8)}` : null) ||
                        "—"}
                    </td>
                    <td className="px-4 py-4">
                      {mode === "invoices" && role === "customer" && row.userId === userId ? (
                        <div className="flex min-w-[370px] flex-col gap-2">
                        <div className="flex flex-nowrap items-center gap-2">
                          <button
                            className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 px-2.5 text-[11px] font-semibold text-blue-800 transition hover:bg-blue-100"
                            onClick={() => setSelectedInvoice(row.id)}
                          >
                            View / pay
                          </button>
                          {row.bookingId && row.status === "PAID" && !row.serviceCompletionConfirmedAt && !row.escrowAutoReleasedAt && <ConfirmCompletionButton invoiceId={row.id} onDone={list.refetch} />}
                          {row.bookingId && row.status === "PAID" && !row.serviceCompletionConfirmedAt && !row.escrowAutoReleasedAt && <Link className="inline-flex min-h-9 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-[11px] font-semibold text-amber-800 transition hover:border-amber-300 hover:bg-amber-100" href={`/customer/disputes?invoiceId=${encodeURIComponent(row.id)}`}>Report a problem</Link>}
                        </div>
                        {row.escrowAutoReleaseAt && !row.escrowAutoReleasedAt && <span className="text-xs text-slate-500">Escrow release scheduled {new Date(row.escrowAutoReleaseAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}.</span>}
                        {row.escrowAutoReleasedAt && <span className="text-xs text-slate-600">Escrow released automatically</span>}
                        </div>
                      ) : mode === "invoices" && role === "provider" && row.serviceProviderId === userId && row.bookingId && row.status === "PAID" ? (
                        <ProviderFulfillmentButton invoice={row} onDone={provider.refetch} />
                      ) : mode === "invoices" && role === "admin" ? (
                        <div className="flex min-w-48 flex-col gap-2">
                          <InvoiceEditor invoice={row} />
                          {!['PAID', 'OVER_PAID'].includes(String(row.status)) && (
                            <PaystackPaymentVerification invoice={row} onVerified={result.refetch} />
                          )}
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} count={rows.length} onChange={setPage} />
        </>
      )}
      </div>
      {role === "customer" && mode === "invoices" && selectedInvoice && typeof document !== "undefined" && createPortal(<div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-[3px] sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedInvoice(""); }}><div role="dialog" aria-modal="true" aria-labelledby="invoice-payment-title" className="max-h-[min(92dvh,900px)] w-full max-w-xl overflow-y-auto rounded-3xl"><InvoiceCheckout key={selectedInvoice} invoiceId={selectedInvoice} onClose={() => setSelectedInvoice("")} /></div></div>, document.body)}
      </div>
    </Workspace>
  );
}

function ProviderFulfillmentButton({ invoice, onDone }: { invoice: ApiRecord; onDone: () => unknown }) {
  const [mutate, action] = useOperationMutationMutation();
  const [message, setMessage] = useState("");
  async function markDelivered() {
    setMessage("");
    try {
      await mutate({ url: `/invoice/${encodeURIComponent(invoice.id)}/mark-fulfilled`, method: "POST", body: {} }).unwrap();
      setMessage("Service marked delivered. The customer can confirm completion or report a problem during the waiting period.");
      void onDone();
    } catch (error) {
      const requestError = error as { data?: { message?: string | string[] }; message?: string };
      const text = requestError.data?.message ?? requestError.message;
      setMessage(Array.isArray(text) ? text.join(" ") : text || "Could not mark the service delivered.");
    }
  }
  if (invoice.escrowAutoReleasedAt) return <span className="text-xs text-slate-600">Escrow released</span>;
  if (invoice.serviceCompletionConfirmedAt) return <span className="text-xs text-slate-600">Customer confirmed completion</span>;
  return <div className="flex max-w-xs flex-col gap-2"><button className="inline-flex min-h-9 items-center justify-center rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60" disabled={action.isLoading || Boolean(invoice.providerFulfilledAt)} onClick={() => void markDelivered()}>{invoice.providerFulfilledAt ? "Service delivered · waiting for customer" : action.isLoading ? "Saving…" : "Mark service delivered"}</button>{invoice.escrowAutoReleaseAt && <span className="text-xs text-slate-500">Scheduled escrow release: {new Date(invoice.escrowAutoReleaseAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>}{message && <span className="text-xs text-slate-600">{message}</span>}</div>;
}

function ConfirmCompletionButton({ invoiceId, onDone }: { invoiceId: string; onDone: () => unknown }) {
  const [mutate, action] = useOperationMutationMutation();
  const [message, setMessage] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  async function confirmCompletion() {
    setMessage("");
    try {
      await mutate({ url: `/invoice/${encodeURIComponent(invoiceId)}/confirm-completion`, method: "POST", body: {} }).unwrap();
      setMessage("Completion confirmed. The provider’s escrow has been released.");
      setDialogOpen(false);
      void onDone();
    } catch (error) {
      const requestError = error as { data?: { message?: string | string[] }; message?: string; error?: string };
      const apiMessage = requestError.data?.message ?? requestError.message ?? requestError.error;
      setMessage(Array.isArray(apiMessage) ? apiMessage.join(" ") : apiMessage || "Could not confirm completion. Check the booking status and event date.");
      setDialogOpen(false);
    }
  }
  return <div>
    <button aria-label="Mark completed" className="inline-flex min-h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-emerald-700 px-2.5 text-[11px] font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60" disabled={action.isLoading} onClick={() => {
      setDialogOpen(true);
    }}>{action.isLoading ? "Confirming…" : "Mark completed"}</button>
    {message && <p className="mt-1 max-w-xs text-xs text-gray-600">{message}</p>}
    <AppDialog open={dialogOpen} title="Confirm service completion" message="Confirm that the service was completed satisfactorily? This releases the held payment to the provider." confirmLabel="Yes, confirm completion" cancelLabel="Go back" onConfirm={() => void confirmCompletion()} onClose={() => setDialogOpen(false)} busy={action.isLoading} />
  </div>;
}

function InvoiceEditor({ invoice }: { invoice: ApiRecord }) {
  const [edit, setEdit] = useState(false);
  const [note, setNote] = useState(invoice.note || "");
  const [date, setDate] = useState(String(invoice.dueDate || "").slice(0, 10));
  const [error, setError] = useState<unknown>();
  const [mutate, action] = useOperationMutationMutation();
  return (
    <>
      <button
        className="text-blue-800 underline"
        onClick={() => setEdit(!edit)}
      >
        Edit invoice
      </button>
      {edit && (
        <form
          className="mt-3 min-w-56 space-y-3"
          onSubmit={async (event) => {
            event.preventDefault();
            try {
              await mutate({
                url: `/invoice/${invoice.id}`,
                method: "PATCH",
                body: {
                  note,
                  dueDate: new Date(`${date}T12:00:00Z`).toISOString(),
                },
              }).unwrap();
              setEdit(false);
            } catch (caught) {
              setError(caught);
            }
          }}
        >
          <label>
            Due date
            <input
              className={fieldClass}
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label>
            Note
            <textarea
              className={fieldClass}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <button className={buttonClass} disabled={action.isLoading}>
            Save
          </button>
          {Boolean(error) && <ApiError error={error} />}
        </form>
      )}
    </>
  );
}

function PaystackPaymentVerification({
  invoice,
  onVerified,
}: {
  invoice: ApiRecord;
  onVerified: () => unknown;
}) {
  const [reference, setReference] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [mutate, action] = useOperationMutationMutation();

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    try {
      await mutate({
        url: `/payment/${encodeURIComponent(invoice.id)}/verify-paystack`,
        method: "POST",
        body: { reference: reference.trim() },
      }).unwrap();
      setReference("");
      setMessage("Paystack confirmed this transaction. Invoice status refreshed.");
      void onVerified();
    } catch (caught) {
      setError(getApiError(caught, "Could not verify this Paystack transaction."));
    }
  }

  return (
    <details className="text-xs">
      <summary className="cursor-pointer font-medium text-blue-800 underline underline-offset-2">
        Verify Paystack payment
      </summary>
      <form className="mt-2 min-w-64 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3" onSubmit={verify}>
        <p className="leading-5 text-slate-600">
          Enter the customer’s Paystack transaction reference. The server will verify its status, invoice, amount and currency with Paystack.
        </p>
        <label className="block font-medium text-slate-700">
          Transaction reference
          <input
            className={fieldClass}
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            autoComplete="off"
            required
          />
        </label>
        <button className={buttonClass} type="submit" disabled={action.isLoading || !reference.trim()}>
          {action.isLoading ? "Checking Paystack…" : "Check and apply payment"}
        </button>
        {message && <p role="status" className="text-emerald-700">{message}</p>}
        {error && <p role="alert" className="text-rose-700">{error}</p>}
      </form>
    </details>
  );
}
