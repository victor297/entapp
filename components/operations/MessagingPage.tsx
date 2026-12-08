"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { type ApiRecord } from "@/lib/operations";
import { useOperationListQuery, useOperationMutationMutation } from "@/redux/services/operationsApi";
import { API_BASE_URL } from "@/redux/services/apiConfig";
import { ApiError, buttonClass, fieldClass, Message, Workspace } from "./Workspace";
import { ArrowLeft, Image as ImageIcon, MessageCircle, Search, Send, X } from "lucide-react";
import { io, type Socket } from "socket.io-client";
import { playMessageReceivedSound, unlockMessageSounds } from "@/lib/message-sound";

type BookingChatCard = ApiRecord & {
  bookingId: string;
  invoiceId: string;
  serviceName?: string;
  eventName?: string;
  providerName?: string;
  customerName?: string;
  imageUrl?: string | null;
  conversationId?: string | null;
  bookingReference?: string;
};

export default function MessagingPage({ role }: { role: "customer" | "provider" }) {
  const { userId, user } = useCurrentUser();
  const ready = Boolean(userId && user?.userType === (role === "customer" ? "CUSTOMER" : "SERVICE_PROVIDER"));
  const conversations = useOperationListQuery({ resource: "/messages/conversations" }, { skip: !ready, pollingInterval: 10000 });
  const paidBookings = useOperationListQuery({ resource: "/messages/paid-bookings" }, { skip: !ready || role !== "customer", pollingInterval: 15000 });
  const [selectedId, setSelectedId] = useState("");
  const [body, setBody] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState<unknown>();
  const [searchText, setSearchText] = useState("");
  const [liveMessages, setLiveMessages] = useState<ApiRecord[]>([]);
  const [socketConnected, setSocketConnected] = useState(false);
  const deepLinkHandled = useRef(false);
  const socketRef = useRef<Socket | null>(null);
  const [mutate, action] = useOperationMutationMutation();
  const messages = useOperationListQuery({ resource: `/messages/conversations/${encodeURIComponent(selectedId)}/messages` }, { skip: !selectedId || !ready, pollingInterval: selectedId && !socketConnected ? 4000 : 0 });
  const threadBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLiveMessages([]);
    setSocketConnected(false);
    if (!selectedId || !ready) return;

    const socket = io(`${new URL(API_BASE_URL).origin}/messages`, {
      auth: callback => callback({ token: localStorage.getItem("access_token") || sessionStorage.getItem("access_token") || "" }),
      reconnection: true,
      reconnectionDelay: 500,
      reconnectionDelayMax: 5000,
      timeout: 10000,
    });
    socketRef.current = socket;

    const joinThread = () => {
      setSocketConnected(true);
      socket.emit("conversation:join", { conversationId: selectedId });
    };
    const handleNewMessage = (message: ApiRecord) => {
      if (message.conversationId !== selectedId) return;
      if (message.senderId !== userId) playMessageReceivedSound();
      setLiveMessages(current => current.some(existing => existing.id === message.id) ? current : [...current, message]);
      void messages.refetch();
      void conversations.refetch();
      if (role === "customer") void paidBookings.refetch();
    };
    const disconnected = () => setSocketConnected(false);
    socket.on("connect", joinThread);
    socket.on("disconnect", disconnected);
    socket.on("connect_error", disconnected);
    socket.on("message:new", handleNewMessage);

    return () => {
      socket.emit("conversation:leave", { conversationId: selectedId });
      socket.off("connect", joinThread);
      socket.off("disconnect", disconnected);
      socket.off("connect_error", disconnected);
      socket.off("message:new", handleNewMessage);
      socket.disconnect();
      if (socketRef.current === socket) socketRef.current = null;
      setSocketConnected(false);
    };
  }, [selectedId, ready, messages.refetch, conversations.refetch, paidBookings.refetch, role]);

  useEffect(() => {
    if (!selectedId && conversations.data?.length && window.matchMedia("(min-width: 768px)").matches) setSelectedId(conversations.data[0].id);
  }, [conversations.data, selectedId]);

  const openChat = useCallback(async (booking: BookingChatCard) => {
    setError(undefined); setNotice("");
    if (booking.conversationId) {
      setSelectedId(booking.conversationId);
      return;
    }
    try {
      const conversation = await mutate({ url: "/messages/conversations", method: "POST", body: { invoiceId: booking.invoiceId } }).unwrap();
      setSelectedId(conversation.id);
      await Promise.all([conversations.refetch(), paidBookings.refetch()]);
    } catch (caught) { setError(caught); }
  }, [mutate, conversations.refetch, paidBookings.refetch]);

  useEffect(() => {
    if (role !== "customer" || deepLinkHandled.current || !paidBookings.data?.length) return;
    const requestedInvoiceId = new URLSearchParams(window.location.search).get("invoiceId");
    const booking = (paidBookings.data as BookingChatCard[]).find(row => row.invoiceId === requestedInvoiceId);
    if (booking) {
      deepLinkHandled.current = true;
      void openChat(booking);
    }
  }, [paidBookings.data, role, openChat]);

  async function sendMessage(event: FormEvent) {
    event.preventDefault(); setError(undefined); setNotice("");
    try {
      if (!body.trim() && !attachments.length) return;
      const message = await mutate({ url: `/messages/conversations/${selectedId}/messages`, method: "POST", body: { body: body.trim(), attachments } }).unwrap();
      setLiveMessages(current => current.some(existing => existing.id === message.id) ? current : [...current, message]);
      setBody(""); setAttachments([]); messages.refetch(); conversations.refetch();
    } catch (caught) { setError(caught); }
  }
  async function uploadImages(files: FileList | null) {
    if (!files?.length) return;
    const selectedFiles = Array.from(files).slice(0, 5);
    setUploading(true); setError(undefined);
    try {
      const form = new FormData();
      selectedFiles.forEach(file => form.append("files", file));
      const result = await mutate({ url: "/messages/attachments", method: "POST", body: form }).unwrap();
      setAttachments(current => [...current, ...(result.attachments || [])].slice(0, 5));
    } catch (caught) { setError(caught); } finally { setUploading(false); }
  }

  const selected = conversations.data?.find(row => row.id === selectedId);
  const threadMessages = [...(messages.data ?? []), ...liveMessages.filter(live => !(messages.data ?? []).some(row => row.id === live.id))]
    .sort((a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime());
  useEffect(() => {
    threadBottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [selectedId, threadMessages.length]);
  const search = searchText.trim().toLowerCase();
  const visibleConversations = (conversations.data ?? []).filter(row => !search || `${title(row)} ${counterpart(row)} ${row.lastMessage || ""} ${row.eventName || ""}`.toLowerCase().includes(search));
  const visiblePaidBookings = ((paidBookings.data ?? []) as BookingChatCard[]).filter(row => !search || `${title(row)} ${counterpart(row)} ${row.eventName || ""} ${row.bookingReference || ""}`.toLowerCase().includes(search));
  const startableBookings = visiblePaidBookings.filter(row => !row.conversationId);
  const title = (row: ApiRecord) => String(row.serviceName || "Booking");
  const counterpart = (row: ApiRecord) => String(role === "customer" ? row.providerName || "Service provider" : row.customerName || "Customer");
  const messageTime = (value: unknown) => {
    if (!value) return "";
    const date = new Date(String(value));
    return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString([], { month: "short", day: "numeric" });
  };
  const thumbnail = (row: ApiRecord, size = "h-14 w-14") => <div aria-hidden="true" className={`${size} relative grid shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-blue-100 to-indigo-100 text-lg font-semibold text-blue-700`}>
    {title(row).slice(0, 1).toUpperCase()}
    {row.imageUrl && <img src={String(row.imageUrl)} alt="" onError={event => { event.currentTarget.style.display = "none"; }} className="absolute inset-0 h-full w-full bg-slate-100 object-cover" loading="lazy" />}
  </div>;

  return <Workspace role={role} title="Messages">
    {Boolean(error) && <ApiError error={error} />}{notice && <Message>{notice}</Message>}
    {conversations.error && <ApiError error={conversations.error} retry={conversations.refetch} />}
    {paidBookings.error && role === "customer" && <ApiError error={paidBookings.error} retry={paidBookings.refetch} />}
    <section className="grid min-h-[70vh] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:grid-cols-[340px_minmax(0,1fr)]">
      <aside className={`${selectedId ? "hidden md:flex" : "flex"} min-h-[70vh] flex-col border-r border-slate-200 bg-white`}>
        <div className="border-b border-slate-100 p-5"><div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-700">Inbox</p><h2 className="mt-1 text-xl font-semibold text-slate-950">Messages</h2></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{conversations.data?.length ?? 0}</span></div><div className="relative mt-4"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input aria-label="Search conversations" placeholder="Search conversations" value={searchText} onChange={event => setSearchText(event.target.value)} className={`${fieldClass} !min-h-10 !pl-9 !text-sm`} /></div></div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {conversations.data?.length ? <div className="mb-5"><h3 className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Recent</h3>{visibleConversations.map(row => <button key={row.id} onClick={() => { unlockMessageSounds(); setSelectedId(row.id); }} className={`mb-1 flex w-full items-center gap-3 rounded-xl p-3 text-left transition ${selectedId === row.id ? "bg-blue-50 ring-1 ring-blue-100" : "hover:bg-slate-50"}`}>{thumbnail(row)}<span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold text-slate-900">{counterpart(row)}</span><span className="shrink-0 text-[10px] text-slate-400">{messageTime(row.lastMessageAt)}</span></span><span className="mt-0.5 block truncate text-xs font-medium text-slate-600">{title(row)}{row.eventName ? ` Â· ${row.eventName}` : ""}</span><span className="mt-1 block truncate text-xs text-slate-500">{row.lastMessage || "Start the conversation"}</span></span></button>)}</div> : null}
          {role === "customer" && <div><div className="flex items-center justify-between px-3 pb-2"><h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Start a conversation</h3>{startableBookings.length ? <span className="text-xs text-slate-400">{startableBookings.length}</span> : null}</div>{paidBookings.isFetching && !paidBookings.data?.length ? [1, 2].map(item => <div key={item} className="mx-2 mb-2 h-[76px] animate-pulse rounded-xl bg-slate-100" />) : null}{startableBookings.map(row => <article key={row.bookingId} className="mb-2 rounded-xl border border-slate-100 p-3"><div className="flex items-center gap-3">{thumbnail(row, "h-12 w-12")}<div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-900">{title(row)}</p><p className="truncate text-xs text-slate-500">{counterpart(row)}</p><p className="truncate text-[11px] text-slate-400">{row.eventName || row.bookingReference || "Paid booking"}</p></div></div><button type="button" onClick={() => openChat(row)} disabled={action.isLoading} className="mt-3 inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-3 text-xs font-semibold text-white transition hover:bg-blue-800 disabled:opacity-60"><MessageCircle size={14}/>Message provider</button></article>)}</div>}
          {!conversations.isFetching && !conversations.data?.length && role === "provider" && <div className="px-4 py-10 text-center"><MessageCircle size={24} className="mx-auto text-slate-300"/><p className="mt-3 text-sm font-medium text-slate-700">No conversations yet</p><p className="mt-1 text-xs text-slate-500">Messages from customers with paid bookings will appear here.</p></div>}
          {role === "customer" && !paidBookings.isFetching && !paidBookings.data?.length && !conversations.data?.length && <p className="px-4 py-6 text-center text-xs text-slate-500">Paid bookings will appear here when they are ready for messaging.</p>}
        </div>
      </aside>

      <main className={`${selectedId ? "flex" : "hidden md:flex"} min-h-[70vh] min-w-0 flex-col bg-slate-50/70`}>
        {selected ? <>
          <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6 sm:py-4"><button type="button" aria-label="Back to messages" onClick={() => setSelectedId("")} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-slate-600 hover:bg-slate-100 md:hidden"><ArrowLeft size={20}/></button>{thumbnail(selected, "h-12 w-12 sm:h-14 sm:w-14")}<div className="min-w-0 flex-1"><h2 className="truncate font-semibold text-slate-950">{title(selected)}</h2><p className="truncate text-sm text-slate-600">{counterpart(selected)}{selected.eventName ? ` Â· ${selected.eventName}` : ""}</p><p className="truncate text-[11px] text-slate-400">{selected.bookingReference ? `Booking ${selected.bookingReference}` : "Paid booking"}</p></div><span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 sm:inline-flex"><span className="h-2 w-2 rounded-full bg-emerald-500"/>Payment confirmed</span><span className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-medium sm:inline-flex ${socketConnected ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-500"}`}><span className={`h-1.5 w-1.5 rounded-full ${socketConnected ? "bg-blue-500" : "bg-slate-400"}`}/>{socketConnected ? "Live" : "Syncing"}</span></header>
          <div className="border-b border-slate-100 bg-white/80 px-5 py-2 text-xs text-slate-500 sm:px-6">Conversation about <span className="font-medium text-slate-700">{title(selected)}</span>{selected.eventName ? ` for ${selected.eventName}` : ""}. Keep booking details and payment discussions in this thread.</div>
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-7">{messages.isFetching && !messages.data?.length && <div className="space-y-3">{[1, 2, 3].map(item => <div key={item} className={`h-12 w-2/3 animate-pulse rounded-2xl bg-slate-200 ${item % 2 ? "ml-auto" : ""}`} />)}</div>}{messages.error && <ApiError error={messages.error} retry={messages.refetch} />}{!messages.isFetching && !messages.error && !threadMessages.length && <div className="py-12 text-center"><div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-700"><MessageCircle size={22}/></div><p className="mt-3 font-medium text-slate-800">Start the conversation</p><p className="mt-1 text-sm text-slate-500">Send a message about this booking to {counterpart(selected)}.</p></div>}{threadMessages.map(message => <div key={message.id} className={`flex ${message.senderId === userId ? "justify-end" : "justify-start"}`}><div className={`max-w-[88%] rounded-2xl px-4 py-3 shadow-sm sm:max-w-[75%] ${message.senderId === userId ? "rounded-br-md bg-blue-700 text-white" : "rounded-bl-md border border-slate-200 bg-white text-slate-900"}`}><p className="whitespace-pre-wrap break-words text-sm leading-6">{message.body}</p>{(message.attachments || []).map((url: string) => <img key={url} src={url} alt="Message attachment" className="mt-2 max-h-64 max-w-full rounded-lg object-cover" loading="lazy"/>)}<time className="mt-1.5 block text-right text-[10px] opacity-65">{message.createdAt ? new Date(message.createdAt).toLocaleString() : ""}</time></div></div>)}<div ref={threadBottomRef} /></div>
          <form onSubmit={sendMessage} className="border-t border-slate-200 bg-white p-3 sm:p-4">{attachments.length > 0 && <div className="mb-2 flex flex-wrap gap-2">{attachments.map(url => <span key={url} className="relative"><img src={url} alt="Selected attachment" className="h-14 w-14 rounded-lg object-cover"/><button type="button" onClick={() => setAttachments(current => current.filter(item => item !== url))} className="absolute -right-1 -top-1 rounded-full bg-red-600 p-0.5 text-white"><X size={12}/></button></span>)}</div>}<div className="flex items-end gap-2"><label className="grid h-12 w-12 shrink-0 cursor-pointer place-items-center rounded-xl bg-slate-100 text-blue-700"><ImageIcon size={18}/><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={event => { void uploadImages(event.target.files); event.currentTarget.value = ""; }}/></label><textarea aria-label="Message" maxLength={4000} rows={2} className={`${fieldClass} !min-h-[48px] resize-none`} value={body} onChange={event => setBody(event.target.value)} placeholder={`Message ${counterpart(selected)}…`} /><button aria-label="Send message" className={`${buttonClass} !grid !h-12 !w-12 !shrink-0 !place-items-center !rounded-xl !p-0`} disabled={!selectedId || action.isLoading || uploading || (!body.trim() && !attachments.length)}>{action.isLoading ? <span className="text-xs">…</span> : <Send size={18}/>}</button></div><p className="mt-2 px-1 text-[10px] text-slate-400">Messages are shared only between the customer and provider on this booking. Images are limited to 5 per message.</p></form>        </> : <div className="m-auto hidden max-w-sm px-8 text-center md:block"><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-blue-700"><MessageCircle size={25}/></div><h2 className="mt-4 text-lg font-semibold text-slate-900">Your booking messages</h2><p className="mt-1 text-sm leading-6 text-slate-500">Choose a conversation to read messages, or select a paid booking to start one.</p></div>}
      </main>
    </section>
  </Workspace>;
}
