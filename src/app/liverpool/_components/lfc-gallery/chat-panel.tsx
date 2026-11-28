"use client";

import { Hand, MessageCircle, Send, Users, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "~/components/ui/button";
import type { SocialState } from "./social-types";

export const ChatPanel = ({ social, send, greet }: {
  social: SocialState; send: (text: string) => Promise<void>; greet: () => Promise<void>;
}) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [readThrough, setReadThrough] = useState(0);
  const bottom = useRef<HTMLDivElement>(null);
  const lastId = social.messages.at(-1)?.id ?? 0;
  const unread = social.messages.filter((message) => message.id > readThrough).length;
  useEffect(() => {
    if (open) bottom.current?.scrollIntoView({ block: "nearest" });
  }, [open, lastId]);
  const toggle = () => {
    if (document.pointerLockElement) document.exitPointerLock();
    setReadThrough(lastId);
    setOpen(!open);
  };
  const action = async (task: () => Promise<void>) => {
    setSending(true);
    setError("");
    try { await task(); } catch (cause) { setError(cause instanceof Error ? cause.message : "Mất kết nối. Hãy thử lại."); }
    finally { setSending(false); }
  };
  return (
    <div className="lfc-social pointer-events-none absolute bottom-3 left-3 z-20 w-[min(22rem,calc(100%-1.5rem))] sm:w-80 [&>section]:pointer-events-auto [&>button]:pointer-events-auto">
      {open && (
        <section id="lfc-chat" aria-label="Trò chuyện chung" className="mb-2 flex max-h-[min(28rem,65dvh)] flex-col overflow-hidden rounded-xl border border-border bg-background/95 shadow-2xl backdrop-blur-md">
          <header className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
            <div>
              <h2 className="text-sm font-semibold">Khán đài Kop · Chat chung</h2>
              <p role="status" className="text-xs text-muted-foreground">{social.connected ? `${social.visitors.length} người đang tham quan` : "Đang kết nối lại…"}</p>
            </div>
            <Button size="icon" variant="ghost" onClick={toggle} aria-label="Đóng chat"><X /></Button>
          </header>
          <div className="border-b border-border px-3 py-2">
            <p className="mb-2 truncate text-xs text-muted-foreground" title={social.visitors.map((visitor) => visitor.name).join(", ")}>
              {social.visitors.map((visitor) => visitor.name).join(" · ") || "Đang tìm người cùng tham quan…"}
            </p>
            <Button variant="outline" size="sm" disabled={!social.connected || sending} onClick={() => void action(greet)}><Hand /> Chào mọi người</Button>
          </div>
          <div role="log" aria-label="Tin nhắn" aria-live="polite" aria-relevant="additions" className="min-h-20 flex-1 space-y-3 overflow-y-auto p-3 text-sm select-text">
            {social.messages.length === 0 && <p className="text-muted-foreground">Chào một người bạn mới! Tin nhắn hiển thị với mọi người trong phòng.</p>}
            {social.messages.map((message) => (
              <div key={message.id} className="break-words [overflow-wrap:anywhere]">
                <p className="mb-0.5 flex items-baseline gap-2"><strong className="text-(--lfc-gold)">{message.name}</strong><time className="text-[11px] text-muted-foreground" dateTime={new Date(message.time).toISOString()}>{new Date(message.time).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</time></p>
                <p>{message.text}</p>
              </div>
            ))}
            <div ref={bottom} />
          </div>
          <form className="border-t border-border p-2" onSubmit={(event) => {
            event.preventDefault();
            const text = draft.trim();
            if (!text || sending) return;
            void action(async () => { await send(text); setDraft(""); });
          }}>
            {error && <p role="alert" className="mb-2 text-xs text-red-400">{error}</p>}
            <div className="flex gap-2">
              <input autoFocus aria-label="Tin nhắn của bạn" placeholder="Nhắn với mọi người…" maxLength={300} value={draft} onChange={(event) => setDraft(event.target.value)} className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
              <Button type="submit" size="icon" disabled={!social.connected || sending || !draft.trim()} aria-label="Gửi tin nhắn"><Send /></Button>
            </div>
          </form>
        </section>
      )}
      <Button variant="outline" size="sm" onClick={toggle} aria-controls="lfc-chat" aria-expanded={open} className="bg-background/95 shadow-lg">
        <MessageCircle /> <span className="sm:hidden">{open ? "Đóng" : "Chat"}</span><span className="hidden sm:inline">{open ? "Thu gọn" : "Trò chuyện"}</span>
        <span className="flex items-center gap-1 border-l border-border pl-2"><Users className="size-3.5" />{social.connected ? social.visitors.length : "…"}</span>
        {!open && unread > 0 && <span className="rounded-full bg-primary px-1.5 text-primary-foreground" aria-label={`${unread} tin chưa đọc`}>{unread}</span>}
      </Button>
    </div>
  );
};
