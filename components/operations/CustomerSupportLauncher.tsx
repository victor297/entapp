"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Headphones, Image as ImageIcon, Send, X } from "lucide-react";
import { io, type Socket } from "socket.io-client";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { type ApiRecord } from "@/lib/operations";
import { API_BASE_URL } from "@/redux/services/apiConfig";
import { playMessageReceivedSound, unlockMessageSounds } from "@/lib/message-sound";
import { useOperationListQuery, useOperationMutationMutation, useOperationRecordQuery } from "@/redux/services/operationsApi";

export default function CustomerSupportLauncher() {
  const { userId, user } = useCurrentUser();
  const ready = Boolean(userId && user?.userType === "CUSTOMER");
  const [open, setOpen] = useState(false);
  const [conversationId, setConversationId] = useState("");
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [liveMessages, setLiveMessages] = useState<ApiRecord[]>([]);
  const [socketConnected, setSocketConnected] = useState(false);
  const [openingChat, setOpeningChat] = useState(false);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const openedRef = useRef(false);
  const contact = useOperationRecordQuery("/app-settings/support-contact", { pollingInterval: 30000, refetchOnMountOrArgChange: true });
  const enabled = Boolean(contact.data?.enabled);
  const conversations = useOperationListQuery({ resource: "/messages/support/conversations" }, { skip: !ready || !enabled, pollingInterval: open ? 0 : 15000 });
  const [mutate] = useOperationMutationMutation();
  const thread = useOperationListQuery({ resource: `/messages/support/conversations/${encodeURIComponent(conversationId)}/messages` }, { skip: !ready || !conversationId || !open, pollingInterval: open && conversationId && !socketConnected ? 4000 : 0 });
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !ready || !enabled || conversationId || openingChat || conversations.isFetching || openedRef.current) return;
    if (conversations.error) { setError("We couldnÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢t load your support conversations. Please retry."); return; }
    const active = conversations.data?.find(row => row.status === "OPEN");
    if (active) { setConversationId(active.id); return; }
    openedRef.current = true;
    setOpeningChat(true);
    setError("");
    void mutate({ url: "/messages/support/conversations", method: "POST" }).unwrap()
      .then(row => { setConversationId(row.id); void conversations.refetch(); })
      .catch(() => { setError("We couldnÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢t open support chat. Please try again."); openedRef.current = false; })
      .finally(() => setOpeningChat(false));
  }, [open, ready, enabled, conversationId, openingChat, conversations.isFetching, conversations.error, conversations.data, conversations.refetch, mutate]);

  useEffect(() => {
    setLiveMessages([]);
    setSocketConnected(false);
    if (!conversationId || !open || !ready || !enabled) return;
    const socket = io(`${new URL(API_BASE_URL).origin}/messages`, {
      auth: callback => callback({ token: localStorage.getItem("access_token") || sessionStorage.getItem("access_token") || "" }),
      reconnection: true, reconnectionDelay: 500, reconnectionDelayMax: 5000, timeout: 10000,
    });
    socketRef.current = socket;
    const join = () => { setSocketConnected(true); socket.emit("support:conversation:join", { conversationId }); };
    const disconnect = () => setSocketConnected(false);
    const onMessage = (message: ApiRecord) => {
      if (message.conversationId !== conversationId) return;
      if (message.senderId !== userId) playMessageReceivedSound();
      setLiveMessages(current => current.some(row => row.id === message.id) ? current : [...current, message]);
      void thread.refetch();
      void conversations.refetch();
    };
    socket.on("connect", join); socket.on("disconnect", disconnect); socket.on("connect_error", disconnect); socket.on("support:message:new", onMessage);
    return () => {
      socket.emit("support:conversation:leave", { conversationId });
      socket.off("connect", join); socket.off("disconnect", disconnect); socket.off("connect_error", disconnect); socket.off("support:message:new", onMessage); socket.disconnect();
      if (socketRef.current === socket) socketRef.current = null;
      setSocketConnected(false);
    };
  }, [conversationId, open, ready, enabled, thread.refetch, conversations.refetch]);

  const messages = [...(thread.data ?? []), ...liveMessages.filter(message => !(thread.data ?? []).some(row => row.id === message.id))]
    .sort((a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime());
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages.length, open]);

  async function send(event: FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!conversationId || (!body && !attachments.length) || sending) return;
    setError(""); setSending(true);
    try {
      const message = await mutate({ url: `/messages/support/conversations/${encodeURIComponent(conversationId)}/messages`, method: "POST", body: { body, attachments } }).unwrap();
      setLiveMessages(current => current.some(row => row.id === message.id) ? current : [...current, message]);
      setDraft(""); setAttachments([]); void thread.refetch(); void conversations.refetch();
    } catch { setError("Your message didnÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢t send. Please try again."); }
    finally { setSending(false); }
  }

  async function uploadImages(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true); setError("");
    try { const form = new FormData(); Array.from(files).slice(0, 5).forEach(file => form.append("files", file)); const uploaded = await mutate({ url: "/messages/attachments", method: "POST", body: form }).unwrap(); setAttachments(current => [...current, ...(uploaded.attachments || [])].slice(0, 5)); }
    catch { setError("The images could not be uploaded. Please try again."); }
    finally { setUploading(false); }
  }

  if (!enabled || !ready) return null;
  return <div className="fixed bottom-5 right-5 z-40">
    {open && <section aria-label="Live customer support chat" className="mb-3 flex h-[min(34rem,calc(100dvh-7rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
      <header className="flex shrink-0 items-center justify-between bg-[#0b2447] px-4 py-3 text-white">
        <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-white/15"><Headphones size={19} /></span><div><h2 className="text-sm font-semibold">Customer support</h2><p className="text-xs text-blue-100">{socketConnected ? "Live chat connected" : "Connecting to supportÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦"}</p></div></div>
        <button type="button" aria-label="Close support chat" onClick={() => setOpen(false)} className="rounded-lg p-2 hover:bg-white/10"><X size={18} /></button>
      </header>
      <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4" aria-live="polite">
        {!conversationId && (openingChat || conversations.isFetching) && <div className="animate-pulse rounded-xl bg-white p-4 text-sm text-slate-500 shadow-sm">Opening a secure support conversationÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦</div>}
        {conversationId && !messages.length && <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm leading-5 text-blue-950">Hi! Tell us what happened, and a customer representative will reply here.</div>}
        {messages.map(message => {
          const mine = message.senderId === userId;
          return <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}><div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 shadow-sm ${mine ? "rounded-br-md bg-blue-700 text-white" : "rounded-bl-md border border-slate-200 bg-white text-slate-800"}`}><p className="whitespace-pre-wrap break-words text-sm leading-5">{message.body}</p>{(message.attachments || []).map((url: string) => <img key={url} src={url} alt="Support attachment" className="mt-2 max-h-48 max-w-full rounded-lg object-cover" loading="lazy"/>)}<time className={`mt-1 block text-right text-[10px] ${mine ? "text-blue-100" : "text-slate-400"}`}>{message.createdAt ? new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : ""}</time></div></div>;
        })}
        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}<button type="button" onClick={() => { setError(""); openedRef.current = false; void conversations.refetch(); }} className="ml-1 font-semibold underline">Retry</button></p>}
        {thread.error && <p className="text-xs text-red-700">Chat history couldnÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢t refresh. New messages will still appear when connected.</p>}
        {contact.data?.email && <a className="block text-center text-xs font-medium text-blue-800 underline underline-offset-4" href={`mailto:${encodeURIComponent(contact.data.email)}`}>Email support instead</a>}
        <div ref={bottomRef} />
      </div>
      <form onSubmit={send} className="shrink-0 border-t border-slate-200 bg-white p-3">{attachments.length > 0 && <div className="mb-2 flex flex-wrap gap-2">{attachments.map(url => <span key={url} className="relative"><img src={url} alt="Selected attachment" className="h-12 w-12 rounded-lg object-cover"/><button type="button" onClick={() => setAttachments(current => current.filter(item => item !== url))} className="absolute -right-1 -top-1 rounded-full bg-red-600 p-0.5 text-white"><X size={11}/></button></span>)}</div>}<div className="flex items-end gap-2"><label className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-xl bg-slate-100 text-blue-700"><ImageIcon size={17}/><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={event => { void uploadImages(event.target.files); event.currentTarget.value = ""; }}/></label><textarea aria-label="Write a message to support" rows={1} maxLength={4000} value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} placeholder="Write a message..." disabled={!conversationId || openingChat} className="max-h-28 min-h-11 flex-1 resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100" /><button aria-label="Send message" disabled={(!draft.trim() && !attachments.length) || sending || uploading || !conversationId} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-700 text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50">{sending ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Send size={17} />}</button></div></form>
    </section>}
      <button type="button" aria-expanded={open} onClick={() => { unlockMessageSounds(); setOpen(value => !value); }} className="flex min-h-12 items-center gap-2 rounded-full bg-[#0b2447] px-5 text-sm font-semibold text-white shadow-lg transition hover:bg-blue-900 focus:outline-none focus:ring-4 focus:ring-blue-200"><Headphones size={18} />{open ? "Close support" : "Chat with support"}</button>
  </div>;
}
