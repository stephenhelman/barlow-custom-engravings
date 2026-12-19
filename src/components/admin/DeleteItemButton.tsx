"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

interface DeleteItemButtonProps {
  id: string;
  title: string;
  /** "touch" renders full 44px-high buttons for the phone card layout. */
  variant?: "inline" | "touch";
}

export function DeleteItemButton({ id, title, variant = "inline" }: DeleteItemButtonProps) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleDelete() {
    setBusy(true);
    try {
      const res = await fetch(`/api/items/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        // 409 = an order still references this item; the API message explains and suggests Sold
        toast.error(data.error ?? `Failed to delete item (HTTP ${res.status})`, {
          duration: res.status === 409 ? 8000 : 4000,
        });
        return;
      }
      toast.success(`"${title}" deleted`);
      router.refresh();
    } catch {
      toast.error("Could not reach the server. The item was not deleted.");
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  const touch = variant === "touch";
  const base = touch
    ? "inline-flex items-center justify-center min-h-11 px-4 rounded-lg border text-sm font-body font-medium transition-colors"
    : "text-xs font-body transition-colors";

  if (confirming) {
    return (
      <span className={`flex items-center ${touch ? "gap-2" : "gap-1.5"}`}>
        <button
          onClick={handleDelete}
          disabled={busy}
          className={`${base} ${touch ? "border-red-800/60" : ""} text-red-400 hover:text-red-300 disabled:opacity-50`}
        >
          {busy ? "Deleting..." : "Confirm"}
        </button>
        <button
          onClick={() => setConfirming(false)}
          disabled={busy}
          className={`${base} ${touch ? "border-border" : ""} text-text-muted hover:text-text`}
        >
          Cancel
        </button>
      </span>
    );
  }

  return (
    <button
      onClick={() => setConfirming(true)}
      aria-label={`Delete ${title}`}
      className={`${base} ${touch ? "border-border text-text-muted" : "text-text-faint"} hover:text-red-400`}
    >
      Delete
    </button>
  );
}
