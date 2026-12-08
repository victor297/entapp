"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { io, type Socket } from "socket.io-client";
import { ArrowLeft, Headphones, Send } from "lucide-react";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { type ApiRecord } from "@/lib/operations";
import { API_BASE_URL } from "@/redux/services/apiConfig";
import { playMessageReceivedSound, unlockMessageSounds } from "@/lib/message-sound";
import { ApiError, buttonClass, fieldClass, Message, Workspace } from "./Workspace";
import { useOperationListQuery, useOperationMutationMutation } from "@/redux/services/operationsApi";

export default function SupportInboxPage() {
  const { userId, user } = useCurrentUser();
  const ready = Boolean(userId && user?.userType === "ADMIN");
  const conversations = useOperationListQuery({ resource: "/messages/support/conversations" }, { skip: !ready, pollingInterval: 15000 });
  const [mutate, action] = useOperationMutationMutation();
  const [selectedId, setSelectedId] = useState("");
  const [draft, setDraft] = useState("");
  const [liveMessages, setLiveMessages] = useState<ApiRecord[]>([]);
  const [socketConnected, setSocketConnected] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState<unknown>();
  const socketRef = useRef<Socket | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const thread = useOperationListQuery({ resource: `/messages/support/conversations/${encodeURIComponent(selectedId)}/messages` }, { skip: !ready || !selectedId, pollingInterval: selectedId && !socketConnected ? 4000 : 0 });

  useEffect(() => {
    if (!selectedId && conversations.data?.length) setSelectedId(conversations.data.find(row => row.status === "OPEN")?.id || "");
    if (selectedId && !conversations.data?.some(row => row.id === selectedId)) setSelectedId(conversations.data?.find(row => row.status === "OPEN")?.id || "");
  }, [conversations.data, selectedId]);

  useEffect(() => {
    setLiveMessages([]); setSocketConnected(false);
    if (!selectedId || !ready) return;
    const socket = io(`${new URL(API_BASE_URL).origin}/messages`, {
      auth: callback => callback({ token: localStorage.getItem("access_token") || sessionStorage.getItem("access_token") || "" }),
      reconnection: true, reconnectionDelay: 500, reconnectionDelayMax: 5000, timeout: 10000,
    });
    socketRef.current = socket;
    const join = () => { setSocketConnected(true); socket.emit("support:conversation:join", { conversationId: selectedId }); };
    const disconnect = () => setSocketConnected(false);
    const receive = (message: ApiRecord) => {
      if (message.conversationId !== selectedId) return;
      if (message.senderId !== userId) playMessageReceivedSound();
      setLiveMessages(current => current.some(row => row.id === message.id) ? current : [...current, message]);
      void thread.refetch(); void conversations.refetch();
    };
    socket.on("connect", join); socket.on("disconnect", disconnect); socket.on("connect_error", disconnect); socket.on("support:message:new", receive);
    return () => {
      socket.emit("support:conversation:leave", { conversationId: selectedId });
      socket.off("connect", join); socket.off("disconnect", disconnect); socket.off("connect_error", disconnect); socket.off("support:message:new", receive); socket.disconnect();
      if (socketRef.current === socket) socketRef.current = null;
      setSocketConnected(false);
    };
  }, [selectedId, ready, thread.refetch, conversations.refetch]);

  const rows = [...(thread.data ?? []), ...liveMessages.filter(message => !(thread.data ?? []).some(row => row.id === message.id))]
    .sort((a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime());
  const selected = conversations.data?.find(row => row.id === selectedId);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [rows.length, selectedId]);

  async function send(event: FormEvent) {
    event.preventDefault(); const body = draft.trim();
    if (!selectedId || !body) return;
    setError(undefined);
    try {
      const message = await mutate({ url: `/messages/support/conversations/${encodeURIComponent(selectedId)}/messages`, method: "POST", body: { body } }).unwrap();
      setLiveMessages(current => current.some(row => row.id === message.id) ? current : [...current, message]);
      setDraft(""); void thread.refetch(); void conversations.refetch();
    } catch (caught) { setError(caught); }
  }

  async function resolve() {
    if (!selectedId) return;
    setError(undefined); setNotice("");
    try {
      await mutate({ url: `/messages/support/conversations/${encodeURIComponent(selectedId)}/resolve`, method: "POST" }).unwrap();
      setNotice("Support conversation resolved."); setSelectedId(""); await conversations.refetch();
    } catch (caught) { setError(caught); }
  }

  return <Workspace role="admin" title="Customer support inbox">
    <p className="mb-4 text-sm text-slate-600">Reply to customers who contact support from the floating chat on their dispute page.</p>
    {notice && <Message>{notice}</Message>}{Boolean(error) && <ApiError error={error} />}
    {conversations.error && <ApiError error={conversations.error} retry={conversations.refetch} />}
    <section className="grid min-h-[70vh] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:grid-cols-[330px_minmax(0,1fr)]">
      <aside className={`${selectedId ? "hidden md:flex" : "flex"} min-h-[70vh] flex-col border-r border-slate-200`}>
        <header className="border-b border-slate-100 p-5"><p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Inbox</p><h2 className="mt-1 text-xl font-semibold">Support conversations</h2><p className="mt-1 text-sm text-slate-500">{conversations.data?.length ?? 0} conversations</p></header>
        <div className="flex-1 overflow-y-auto p-3">
          {conversations.isFetching && !conversations.data?.length && <div className="space-y-2">{[1, 2, 3].map(item => <div key={item} className="h-16 animate-pulse rounded-xl bg-slate-100" />)}</div>}
          {conversations.data?.map(row => <button type="button" key={row.id} onClick={() => { unlockMessageSounds(); setSelectedId(row.id); setNotice(""); }} className={`mb-2 w-full rounded-xl border p-3 text-left transition ${row.id === selectedId ? "border-blue-200 bg-blue-50" : "border-slate-100 hover:bg-slate-50"}`}>
            <span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold text-slate-900">{row.customerName || "Customer"}</span><span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${row.status === "OPEN" ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{row.status === "OPEN" ? "Open" : "Resolved"}</span></span>
            <span className="mt-1 block truncate text-xs text-slate-500">{row.customerEmail || "Customer account"}</span>
            <span className="mt-1 block truncate text-xs text-slate-600">{row.lastMessage || "New support conversation"}</span>
          </button>)}
          {!conversations.isFetching && !conversations.data?.length && <div className="p-4 text-sm text-slate-500">No customer conversations yet.</div>}
        </div>
      </aside>
      <div className={`${selectedId ? "flex" : "hidden md:flex"} min-h-[70vh] min-w-0 flex-col bg-slate-50`}>
        {selected ? <>
          <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3"><button type="button" aria-label="Back to support inbox" onClick={() => setSelectedId("")} className="rounded-lg p-2 hover:bg-slate-100 md:hidden"><ArrowLeft size={18} /></button><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-100 text-blue-800"><Headphones size={18} /></span><div className="min-w-0"><h2 className="truncate font-semibold text-slate-900">{selected.customerName || "Customer"}</h2><p className="truncate text-xs text-slate-500">{selected.customerEmail || "Customer support chat"} Â· {socketConnected ? "Live" : "Reconnectingâ€¦"}</p></div></div>
            {selected.status === "OPEN" && <button type="button" onClick={resolve} disabled={action.isLoading} className="shrink-0 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Resolve</button>}
          </header>
          <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-6" aria-live="polite">
            {thread.isFetching && !thread.data?.length && <div className="animate-pulse rounded-xl bg-white p-4 text-sm text-slate-500">Loading conversationâ€¦</div>}
            {rows.map(message => { const mine = message.senderId === userId; return <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}><div className={`max-w-[82%] rounded-2xl px-4 py-3 shadow-sm ${mine ? "rounded-br-md bg-blue-700 text-white" : "rounded-bl-md border border-slate-200 bg-white text-slate-800"}`}><p className="whitespace-pre-wrap break-words text-sm leading-6">{message.body}</p>{(message.attachments || []).map((url: string) => <img key={url} src={url} alt="Support attachment" className="mt-2 max-h-64 max-w-full rounded-lg object-cover" loading="lazy"/>)}<time className={`mt-1 block text-right text-[10px] ${mine ? "text-blue-100" : "text-slate-400"}`}>{message.createdAt ? new Date(message.createdAt).toLocaleString([], { dateStyle: "short", timeStyle: "short" }) : ""}</time></div></div>; })}
            <div ref={bottomRef} />
          </div>
          {selected.status === "OPEN" ? <form onSubmit={send} className="flex items-end gap-3 border-t border-slate-200 bg-white p-3 sm:p-4"><textarea aria-label="Write a reply" rows={1} maxLength={4000} value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} placeholder="Reply to customerâ€¦" className={`${fieldClass} !min-h-11 flex-1 resize-y`} /><button aria-label="Send reply" disabled={!draft.trim() || action.isLoading} className={`${buttonClass} !min-h-11 !px-4`}><Send size={17} /></button></form> : <div className="border-t bg-white p-4 text-center text-sm text-slate-500">This conversation has been resolved.</div>}
        </> : <div className="m-auto max-w-sm p-8 text-center"><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-100 text-blue-800"><Headphones size={24} /></span><h2 className="mt-4 text-lg font-semibold text-slate-900">Your support inbox</h2><p className="mt-2 text-sm text-slate-500">Choose a customer conversation to read and reply.</p></div>}
      </div>
    </section>
  </Workspace>;
}
