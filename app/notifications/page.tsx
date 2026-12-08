"use client";

import { useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { ApiError, Message, Workspace } from "@/components/operations/Workspace";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { type ApiRecord } from "@/lib/operations";
import { useOperationListQuery, useOperationMutationMutation } from "@/redux/services/operationsApi";

export default function NotificationsPage() {
  const { userId } = useCurrentUser();
  const notifications = useOperationListQuery({ resource: "/notifications", params: { limit: 50 } }, { skip: !userId });
  const [mutate, mutation] = useOperationMutationMutation();
  const [actionError, setActionError] = useState<unknown>();
  const rows: ApiRecord[] = notifications.data ?? [];
  const unread = rows.filter(row => row.isRead !== true);

  async function markRead(id: string) {
    setActionError(undefined);
    try {
      await mutate({ url: `/notifications/${encodeURIComponent(id)}`, method: "PATCH" }).unwrap();
      notifications.refetch();
    } catch (error) { setActionError(error); }
  }

  async function markAllRead() {
    setActionError(undefined);
    try {
      await mutate({ url: "/notifications/read-all", method: "POST" }).unwrap();
      notifications.refetch();
    } catch (error) { setActionError(error); }
  }

  return <Workspace title="Notifications" role="any">
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold text-slate-950">Your notifications</h1><p className="mt-1 text-sm text-slate-600">{unread.length} unread</p></div>
        <button type="button" onClick={markAllRead} disabled={!unread.length || mutation.isLoading} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium disabled:opacity-50"><CheckCheck size={16} />Mark all read</button>
      </div>
      {notifications.isFetching && <Message>Loading notifications…</Message>}
      {notifications.error && <ApiError error={notifications.error} retry={notifications.refetch} />}
      {Boolean(actionError) && <ApiError error={actionError} />}
      {!notifications.isFetching && !notifications.error && !rows.length && <Message>You’re all caught up. New booking and payment updates will appear here.</Message>}
      {!notifications.error && rows.length > 0 && <ul className="divide-y divide-slate-100">{rows.map(row => <li key={row.id} className={`flex items-start gap-3 py-4 ${row.isRead === true ? "" : "bg-blue-50/50"}`}><span className="mt-1 text-blue-700"><Bell size={17} /></span><div className="min-w-0 flex-1"><p className="text-sm text-slate-800">{String(row.message ?? "Notification")}</p><p className="mt-1 text-xs text-slate-500">{row.createdAt ? new Date(String(row.createdAt)).toLocaleString() : ""}</p></div>{row.isRead !== true && <button type="button" disabled={mutation.isLoading} onClick={() => markRead(String(row.id))} className="shrink-0 text-sm font-medium text-blue-700 disabled:opacity-50">Mark read</button>}</li>)}</ul>}
    </section>
  </Workspace>;
}
