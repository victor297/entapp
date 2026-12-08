"use client";

import { useEffect, useState } from "react";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useOperationRecordQuery, useOperationMutationMutation } from "@/redux/services/operationsApi";
import { Workspace, Message, ApiError, fieldClass, buttonClass } from "./Workspace";

type Settings = {
  serviceCharge: string;
  serviceChargeByCurrency: Record<string, string>;
  defaultCurrency: string;
  enabledCurrencies: string[];
  escrowAutoReleaseDays: string;
  notifyOnRequest: boolean;
  notifyCertifiedOnly: boolean;
  visibleToCertifiedOnly: boolean;
  supportContactEnabled: boolean;
  supportEmail: string;
};

const SUPPORTED_CURRENCIES = [
  { code: "NGN", name: "Nigerian naira" },
  { code: "USD", name: "US dollar" },
  { code: "GHS", name: "Ghanaian cedi" },
  { code: "ZAR", name: "South African rand" },
  { code: "KES", name: "Kenyan shilling" },
  { code: "XOF", name: "West African CFA franc" },
] as const;

const initialSettings: Settings = {
  serviceCharge: "",
  serviceChargeByCurrency: { NGN: "" },
  defaultCurrency: "NGN",
  enabledCurrencies: ["NGN"],
  escrowAutoReleaseDays: "7",
  notifyOnRequest: false,
  notifyCertifiedOnly: false,
  visibleToCertifiedOnly: false,
  supportContactEnabled: false,
  supportEmail: "",
};

export default function AdminSettings() {
  const { user } = useCurrentUser();
  const result = useOperationRecordQuery("/admin/app-settings", { skip: user?.userType !== "ADMIN" });
  const [values, setValues] = useState<Settings>(initialSettings);
  const [mutate, action] = useOperationMutationMutation();
  const [error, setError] = useState<unknown>();
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const settings = result.data;
    if (settings) setValues({
      serviceCharge: String(settings.serviceCharge ?? ""),
      serviceChargeByCurrency: Object.fromEntries(SUPPORTED_CURRENCIES.map(currency => [currency.code, String(settings.serviceChargeByCurrency?.[currency.code] ?? (currency.code === "NGN" ? settings.serviceCharge ?? "" : ""))])),
      defaultCurrency: String(settings.defaultCurrency ?? "NGN"),
      enabledCurrencies: Array.isArray(settings.enabledCurrencies) && settings.enabledCurrencies.length ? settings.enabledCurrencies : ["NGN"],
      escrowAutoReleaseDays: String(settings.escrowAutoReleaseDays ?? 7),
      notifyOnRequest: Boolean(settings.notifyOnRequest),
      notifyCertifiedOnly: Boolean(settings.notifyCertifiedOnly),
      visibleToCertifiedOnly: Boolean(settings.visibleToCertifiedOnly),
      supportContactEnabled: Boolean(settings.supportContactEnabled),
      supportEmail: String(settings.supportEmail ?? ""),
    });
  }, [result.data]);

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setValues(current => ({ ...current, [key]: value }));

  return <Workspace role="admin" title="Platform settings">
    {result.isFetching && <Message>Loading platform settings…</Message>}
    {result.error && <ApiError error={result.error} retry={result.refetch} />}
    <form className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6" onSubmit={async event => {
      event.preventDefault(); setError(undefined); setNotice("");
      try {
        await mutate({ url: "/admin/app-settings", method: "POST", body: {
          ...values,
          serviceCharge: Number(values.serviceChargeByCurrency.NGN || values.serviceCharge),
          serviceChargeByCurrency: Object.fromEntries(Object.entries(values.serviceChargeByCurrency).map(([currency, amount]) => [currency, Number(amount || 0)])),
          defaultCurrency: values.defaultCurrency,
          enabledCurrencies: values.enabledCurrencies,
          escrowAutoReleaseDays: Number(values.escrowAutoReleaseDays),
          supportEmail: values.supportEmail.trim() || undefined,
        } }).unwrap();
        setNotice("Platform settings saved.");
      } catch (caught) { setError(caught); }
    }}>
      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold text-slate-900">Platform service charges</h2>
        <p className="text-sm text-slate-600">Set the fixed charge in each currency before enabling it. Existing NGN bookings keep their recorded charge.</p>
        <div className="grid gap-3 sm:grid-cols-2">{SUPPORTED_CURRENCIES.map(currency => <label className="block text-sm font-medium" key={currency.code}>{currency.code} service charge<input required min="0" step="0.01" type="number" className={fieldClass} value={values.serviceChargeByCurrency[currency.code] ?? ""} onChange={event => set("serviceChargeByCurrency", { ...values.serviceChargeByCurrency, [currency.code]: event.target.value })} /></label>)}</div>
      </section>
      <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div>
          <h2 className="font-semibold text-slate-900">Currency availability</h2>
          <p className="mt-1 text-sm text-slate-600">NGN is the default and cannot be disabled. Enable another currency only after its charge and payment gateway settlement are configured.</p>
        </div>
        <label className="block text-sm font-medium">Default currency<select className={fieldClass} value={values.defaultCurrency} onChange={event => set("defaultCurrency", event.target.value)}>{SUPPORTED_CURRENCIES.map(currency => <option key={currency.code} value={currency.code} disabled={!values.enabledCurrencies.includes(currency.code)}>{currency.code} — {currency.name}</option>)}</select></label>
        <div className="grid gap-2 sm:grid-cols-2">
          {SUPPORTED_CURRENCIES.map(currency => <label className="flex items-center gap-3 text-sm" key={currency.code}><input type="checkbox" checked={values.enabledCurrencies.includes(currency.code)} disabled={currency.code === "NGN"} onChange={event => set("enabledCurrencies", event.target.checked ? Array.from(new Set([...values.enabledCurrencies, currency.code])) : values.enabledCurrencies.filter(code => code !== currency.code))} /><span><strong>{currency.code}</strong> <span className="text-slate-500">{currency.name}</span></span></label>)}
        </div>
      </section>
      <label className="block">Wait before automatically releasing booking escrow (days)<input required min="1" max="90" step="1" type="number" className={fieldClass} value={values.escrowAutoReleaseDays} onChange={event => set("escrowAutoReleaseDays", event.target.value)} /><span className="mt-1 block text-sm text-slate-500">The timer starts when the provider marks the paid service delivered. An open customer dispute pauses release.</span></label>
      {([['notifyOnRequest','Notify on requests'],['notifyCertifiedOnly','Notify certified providers only'],['visibleToCertifiedOnly','Restrict visibility to certified providers']] as const).map(([key, label]) => <label className="flex items-start gap-3" key={key}><input className="mt-1" type="checkbox" checked={values[key]} onChange={event => set(key, event.target.checked)} />{label}</label>)}
      <section className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <h2 className="font-semibold text-slate-900">Customer support contact</h2>
        <p className="text-sm text-slate-600">Control whether customers can open a live support chat from the floating button on their dispute page. Admins reply from the Support inbox.</p>
        <label className="flex items-start gap-3"><input className="mt-1" type="checkbox" checked={values.supportContactEnabled} onChange={event => set("supportContactEnabled", event.target.checked)} />Enable customer live support chat</label>
        <label className="block text-sm font-medium">Optional support email fallback<input className={fieldClass} type="email" value={values.supportEmail} onChange={event => set("supportEmail", event.target.value)} placeholder="support@example.com" /></label>
      </section>
      <button className={buttonClass} disabled={action.isLoading || result.isFetching || Boolean(result.error) || !result.data}>{action.isLoading ? "Saving…" : "Save settings"}</button>
    </form>
    {Boolean(error) && <ApiError error={error} />}{notice && <Message>{notice}</Message>}
    <Message>Invoices and wallet balances keep their currency. Provider withdrawals continue to use the supported payout currencies configured for your gateway.</Message>
  </Workspace>;
}
