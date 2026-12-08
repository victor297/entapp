"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Clock3, LoaderCircle, RefreshCw } from "lucide-react";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useOperationMutationMutation, useOperationRecordQuery } from "@/redux/services/operationsApi";
import { Workspace, buttonClass } from "./Workspace";
import { isPaymentConfirmed } from "@/lib/payment-status";

export default function PaymentStatusPage({
  invoiceId,
  paystackReference,
  walletFunding = false,
}: {
  invoiceId: string;
  paystackReference?: string;
  walletFunding?: boolean;
}) {
  const { userId, user } = useCurrentUser();
  const [mutate] = useOperationMutationMutation();
  const attemptedReference = useRef("");
  const [referenceError, setReferenceError] = useState(false);
  const [referenceConfirmed, setReferenceConfirmed] = useState(false);
  const [checkingWindow, setCheckingWindow] = useState(true);
  const invoiceQuery = useOperationRecordQuery(
    `/invoice/${encodeURIComponent(invoiceId)}`,
    {
      skip: !invoiceId || !userId || !user,
      pollingInterval: checkingWindow && Boolean(invoiceId) ? 3000 : 0,
      skipPollingIfUnfocused: true,
    },
  );
  const invoicePaid = isPaymentConfirmed(invoiceQuery.data, userId);
  const completedServicePayment = invoiceQuery.data?.userId === userId && Array.isArray(invoiceQuery.data?.payments)
    && invoiceQuery.data.payments.some((payment: { status?: string }) => payment.status === "COMPLETED");
  const confirmed = (walletFunding && referenceConfirmed) || invoicePaid || completedServicePayment;
  const belongsToAccount = invoiceQuery.data?.userId === userId;

  useEffect(() => {
    const timer = window.setTimeout(() => setCheckingWindow(false), 45000);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (confirmed) window.sessionStorage.removeItem("pendingPayment");
  }, [confirmed]);

  const invoiceHref = `/${user?.userType === "SERVICE_PROVIDER" ? "provider/invoices" : "customer/payments"}${invoiceId ? `?invoiceId=${encodeURIComponent(invoiceId)}` : ""}`;
  const stillChecking = checkingWindow && !confirmed && !invoiceQuery.error;

  const verifyPaystackReturn = useCallback(async () => {
    if (!paystackReference || !userId || !user) return;
    attemptedReference.current = paystackReference;
    setReferenceError(false);
    try {
      await mutate({
        url: "/payment/confirm-paystack",
        method: "POST",
        body: { reference: paystackReference, ...(invoiceId ? { invoiceId } : {}) },
      }).unwrap();
      setReferenceConfirmed(true);
    } catch {
      setReferenceError(true);
    }
  }, [invoiceId, mutate, paystackReference, user, userId]);

  useEffect(() => {
    if (!paystackReference || !userId || !user || attemptedReference.current === paystackReference) return;
    void verifyPaystackReturn();
  }, [paystackReference, user, userId, verifyPaystackReturn]);
  const title = confirmed
    ? "Payment confirmed"
    : invoiceQuery.error
      ? "We couldn’t verify the payment"
      : stillChecking
        ? "Verifying your payment"
        : "Payment still pending";

  return (
    <Workspace role="any" title={title}>
      <section className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col items-center px-6 py-9 text-center sm:px-10 sm:py-12">
          <div
            className={`mb-5 flex h-16 w-16 items-center justify-center rounded-full ${
              confirmed
                ? "bg-emerald-50 text-emerald-600"
                : invoiceQuery.error
                  ? "bg-rose-50 text-rose-600"
                  : "bg-blue-50 text-blue-700"
            }`}
            aria-hidden="true"
          >
            {confirmed ? (
              <CheckCircle2 className="h-8 w-8" />
            ) : invoiceQuery.error ? (
              <AlertCircle className="h-8 w-8" />
            ) : stillChecking ? (
              <LoaderCircle className="h-8 w-8 animate-spin" />
            ) : (
              <Clock3 className="h-8 w-8" />
            )}
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-slate-950">
            {confirmed
              ? "You’re all set"
              : invoiceQuery.error
                ? "Your payment status is unavailable"
                : stillChecking
                  ? "We’re checking the invoice status"
                  : "We haven’t received confirmation yet"}
          </h2>

          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
            {walletFunding
              ? confirmed
                ? "Your payment is confirmed. Your wallet balance should now reflect the funds."
                : "Your wallet will update once the payment provider confirms the transaction. You don’t need to start another payment while this one is being checked."
              : confirmed
                ? invoicePaid ? "Your payment is confirmed. You can now message the provider about this booking." : "Your payment is confirmed. Your invoice may still have an outstanding balance. You can now message the provider about this booking."
                : invoiceQuery.error
                  ? "We couldn’t retrieve the invoice status right now. Check your payments page before trying to pay again."
                  : stillChecking
                    ? "This can take a short while. We’re checking automatically. A return from the payment provider alone does not mean the invoice is paid, so please don’t pay again while we verify it."
                    : "The invoice is not marked paid yet. The payment may still be processing. Check your invoice before trying again, or contact support if the status does not change."}
          </p>

          {invoiceId && (
            <p className="mt-5 rounded-lg bg-slate-50 px-4 py-2 text-xs text-slate-600 sm:text-sm">
              Invoice reference: <span className="font-semibold text-slate-800">{invoiceId}</span>
            </p>
          )}

          {invoiceQuery.error && (
            <p role="alert" className="mt-4 text-sm text-rose-700">
              Check your connection and try again, or open Support options for help.
            </p>
          )}
          {referenceError && (
            <p role="alert" className="mt-4 text-sm text-amber-800">
              We couldn’t verify Paystack’s reference right now. Retry here; don’t pay again while the transaction is checked.
            </p>
          )}

          <div className="mt-7 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row sm:flex-wrap">
            {confirmed ? (
              walletFunding ? (
                <Link className={buttonClass} href="/customer/wallet">View wallet</Link>
              ) : (
                <><Link className={buttonClass} href={invoiceHref}>View paid invoice</Link>{user?.userType === "CUSTOMER" && <Link className="inline-flex min-h-10 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-800 hover:bg-blue-100" href={`/customer/messages?invoiceId=${encodeURIComponent(invoiceId)}`}>Chat with provider</Link>}</>
              )
            ) : (
              <button
                className={buttonClass}
                onClick={() => {
                  if (referenceError && paystackReference) void verifyPaystackReturn();
                  else if (invoiceId) void invoiceQuery.refetch();
                }}
                disabled={(!invoiceId && !walletFunding) || invoiceQuery.isFetching}
              >
                {invoiceQuery.isFetching ? (
                  <><LoaderCircle className="mr-2 h-4 w-4 animate-spin" />Checking status</>
                ) : (
                  <><RefreshCw className="mr-2 h-4 w-4" />{referenceError ? "Retry payment verification" : "Check payment status"}</>
                )}
              </button>
            )}
            {!walletFunding && (
              <Link className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50" href={invoiceHref}>
                View invoice
              </Link>
            )}
            <Link className="inline-flex min-h-10 items-center justify-center px-3 py-2 text-sm font-semibold text-blue-800 underline underline-offset-4" href="/support">
              Support options
            </Link>
          </div>
          {!confirmed && !invoiceQuery.error && !stillChecking && (
            <p className="mt-5 text-xs leading-5 text-slate-500">
              If you were charged, don’t pay again yet. Use the invoice page to confirm the latest status.
            </p>
          )}
          {invoiceQuery.data && !belongsToAccount && (
            <p role="alert" className="mt-5 text-sm text-rose-700">
              This invoice does not belong to your account.
            </p>
          )}
        </div>
      </section>
    </Workspace>
  );
}
