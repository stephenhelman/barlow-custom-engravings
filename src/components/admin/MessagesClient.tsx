"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { EmailAlertBadge } from "@/components/admin/EmailAlertBadge";
import type { ContactMessage } from "@prisma/client";

export function MessagesClient({ initialMessages }: { initialMessages: ContactMessage[] }) {
  const router = useRouter();
  const [messages, setMessages] = useState(initialMessages);
  const [busy, setBusy] = useState<string | null>(null);

  const unread = messages.filter((m) => !m.readAt).length;

  async function setRead(id: string, read: boolean) {
    setBusy(id);
    try {
      const res = await fetch(`/api/messages/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ read }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(`${data.error ?? "Could not update the message"} (HTTP ${res.status})`);
        return;
      }
      const updated: ContactMessage = await res.json();
      // Only change the list once the server confirms
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, readAt: updated.readAt ? new Date(updated.readAt) : null } : m)));
      router.refresh(); // updates the unread count in the nav
    } catch {
      toast.error("Could not reach the server. Nothing was changed.");
    } finally {
      setBusy(null);
    }
  }

  if (messages.length === 0) {
    return <div className="py-16 text-center text-text-muted font-body text-sm">No messages yet.</div>;
  }

  return (
    <>
      <p className="text-sm text-text-muted font-body mb-4">
        {messages.length} {messages.length === 1 ? "message" : "messages"} · {unread} unread
      </p>
      <ul className="flex flex-col gap-3">
        {messages.map((m) => {
          const isUnread = !m.readAt;
          const replySubject = encodeURIComponent(m.subject.toLowerCase().startsWith("re:") ? m.subject : `Re: ${m.subject}`);
          return (
            <li
              key={m.id}
              className={`bg-surface border rounded-xl p-4 flex flex-col gap-3 ${isUnread ? "border-leather/40" : "border-border"}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-text font-body font-medium flex items-center gap-2">
                    {isUnread && <span className="w-2 h-2 rounded-full bg-leather shrink-0" aria-label="Unread" />}
                    <span className="[overflow-wrap:anywhere]">{m.subject}</span>
                  </p>
                  <p className="text-sm text-text-muted font-body [overflow-wrap:anywhere]">
                    {m.name} · <a href={`mailto:${m.email}`} className="text-leather hover:text-leather-light">{m.email}</a>
                    {m.phone ? <> · <a href={`tel:${m.phone}`} className="text-leather hover:text-leather-light">{m.phone}</a></> : null}
                  </p>
                </div>
                <p className="text-xs text-text-faint font-body shrink-0">{new Date(m.createdAt).toLocaleString()}</p>
              </div>

              {m.adminEmailError && (
                <div className="flex flex-col gap-1">
                  <span><EmailAlertBadge /></span>
                  <p className="text-xs text-text-muted font-body [overflow-wrap:anywhere]">
                    The alert email to you did not send, so this page is the only place you&apos;d see this message: {m.adminEmailError}
                  </p>
                </div>
              )}
              {m.customerEmailError && (
                <p className="text-xs text-yellow-400 font-body [overflow-wrap:anywhere]">
                  Confirmation email to the sender failed: {m.customerEmailError}
                </p>
              )}

              <p className="text-sm text-text font-body whitespace-pre-wrap [overflow-wrap:anywhere]">{m.message}</p>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`mailto:${m.email}?subject=${replySubject}`}
                  className="inline-flex items-center justify-center min-h-11 px-4 rounded-lg bg-leather text-bg text-sm font-body font-semibold hover:bg-leather-light transition-colors"
                >
                  Reply
                </a>
                <button
                  type="button"
                  onClick={() => setRead(m.id, isUnread)}
                  disabled={busy === m.id}
                  className="inline-flex items-center justify-center min-h-11 px-4 rounded-lg border border-border text-text-muted text-sm font-body hover:text-text hover:border-border-hover transition-colors disabled:opacity-50"
                >
                  {busy === m.id ? "Saving..." : isUnread ? "Mark as read" : "Mark as unread"}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
