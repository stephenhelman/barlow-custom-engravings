"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import type { Offering } from "@/types";

type OfferingClient = Omit<Offering, "price"> & {
  price: number;
};

/** Parses a typed price. Returns null when it is not a valid non-negative amount. */
function parsePrice(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0) return null;
  return value;
}

/** Reads the server's error message when there is one. */
async function errorMessage(res: Response, fallback: string): Promise<string> {
  const data = await res.json().catch(() => ({}));
  return `${data.error ?? fallback} (HTTP ${res.status})`;
}

export function OfferingsClient({
  initialOfferings,
}: {
  initialOfferings: OfferingClient[];
}) {
  const [offerings, setOfferings] = useState(initialOfferings);
  const [editingPrice, setEditingPrice] = useState<string | null>(null);
  const [tempPrice, setTempPrice] = useState("");
  const [priceError, setPriceError] = useState("");
  const [savingPrice, setSavingPrice] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);
  const [newForm, setNewForm] = useState({
    name: "",
    description: "",
    price: "",
    unit: "each",
  });
  const [adding, setAdding] = useState(false);

  async function toggleActive(id: string, active: boolean) {
    setToggling(id);
    try {
      const res = await fetch(`/api/offerings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active }),
      });
      if (!res.ok) {
        toast.error(await errorMessage(res, "Failed to update"));
        return;
      }
      setOfferings((prev) =>
        prev.map((o) => (o.id === id ? { ...o, active } : o)),
      );
      toast.success(active ? "Offering enabled" : "Offering disabled");
    } catch {
      toast.error("Could not reach the server. Nothing was changed.");
    } finally {
      setToggling(null);
    }
  }

  function startEditPrice(o: OfferingClient) {
    setEditingPrice(o.id);
    setTempPrice(String(Number(o.price)));
    setPriceError("");
  }

  function cancelEditPrice() {
    setEditingPrice(null);
    setPriceError("");
  }

  async function savePrice(id: string) {
    const price = parsePrice(tempPrice);
    if (price === null) {
      setPriceError("Enter a price of 0 or more, e.g. 25 or 24.99");
      return;
    }
    setPriceError("");
    setSavingPrice(true);
    try {
      const res = await fetch(`/api/offerings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ price }),
      });
      if (!res.ok) {
        setPriceError(await errorMessage(res, "Price was not saved"));
        return;
      }
      setOfferings((prev) => prev.map((o) => (o.id === id ? { ...o, price } : o)));
      setEditingPrice(null);
      toast.success("Price updated");
    } catch {
      setPriceError("Could not reach the server. Price was not saved.");
    } finally {
      setSavingPrice(false);
    }
  }

  async function deleteOffering(id: string) {
    setDeleting(id);
    try {
      const res = await fetch(`/api/offerings/${id}`, { method: "DELETE" });
      if (!res.ok) {
        toast.error(await errorMessage(res, "Failed to delete"));
        return;
      }
      setOfferings((prev) => prev.filter((o) => o.id !== id));
      setConfirmDelete(null);
      toast.success("Offering deleted");
    } catch {
      toast.error("Could not reach the server. The offering was not deleted.");
    } finally {
      setDeleting(null);
    }
  }

  async function addOffering() {
    if (!newForm.name.trim()) {
      toast.error("Name is required");
      return;
    }
    // An empty price means 0 (custom quote); anything else must be a valid amount
    const price = newForm.price.trim() === "" ? 0 : parsePrice(newForm.price);
    if (price === null) {
      toast.error("Enter a valid price, or leave it blank for a custom quote");
      return;
    }
    setAdding(true);
    try {
      const res = await fetch("/api/offerings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newForm.name.trim(),
          description: newForm.description.trim() || null,
          price,
          unit: newForm.unit,
          sortOrder: offerings.length,
        }),
      });
      if (!res.ok) {
        toast.error(await errorMessage(res, "Failed to add offering"));
        return;
      }
      const created = await res.json();
      if (!created?.id) {
        toast.error("The server returned an unexpected response. Reload to check.");
        return;
      }
      // price comes back as a string; the table works in numbers
      setOfferings((prev) => [...prev, { ...created, price: Number(created.price) }]);
      setNewForm({ name: "", description: "", price: "", unit: "each" });
      toast.success("Offering added");
    } catch {
      toast.error("Could not reach the server. The offering was not added.");
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      {/* Table */}
      <div className="rounded-xl border border-border overflow-hidden">
        <table className="w-full text-sm font-body">
          <thead>
            <tr className="bg-surface-raised text-text-muted text-xs uppercase tracking-wider">
              <th className="px-3 sm:px-4 py-3 text-left font-semibold">Name</th>
              <th className="px-3 sm:px-4 py-3 text-left font-semibold">Price</th>
              <th className="px-4 py-3 text-left font-semibold hidden sm:table-cell">
                Unit
              </th>
              <th className="px-1 sm:px-4 py-3 text-center font-semibold">Active</th>
              <th className="px-3 sm:px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {offerings.map((o) => (
              <tr
                key={o.id}
                className="bg-surface hover:bg-surface-raised transition-colors"
              >
                <td className="px-3 sm:px-4 py-3">
                  <p className="text-text font-medium">{o.name}</p>
                  {o.description && (
                    <p className="text-xs text-text-muted mt-0.5 line-clamp-1">
                      {o.description}
                    </p>
                  )}
                </td>
                <td className="px-3 sm:px-4 py-2">
                  {editingPrice === o.id ? (
                    <div className="flex flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-text-muted">$</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          value={tempPrice}
                          onChange={(e) => {
                            setTempPrice(e.target.value);
                            setPriceError("");
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") savePrice(o.id);
                            if (e.key === "Escape") cancelEditPrice();
                          }}
                          aria-label={`Price for ${o.name}`}
                          aria-invalid={priceError ? true : undefined}
                          className="w-24 min-h-11 px-2 rounded bg-bg border border-leather/40 text-text text-sm focus:outline-none"
                          autoFocus
                          step="0.01"
                          min="0"
                        />
                        <button
                          type="button"
                          onClick={() => savePrice(o.id)}
                          disabled={savingPrice}
                          className="min-h-11 px-3 rounded-lg bg-leather text-bg text-sm font-semibold font-body hover:bg-leather-light disabled:opacity-50 transition-colors"
                        >
                          {savingPrice ? "Saving..." : "Save"}
                        </button>
                        <button
                          type="button"
                          onClick={cancelEditPrice}
                          disabled={savingPrice}
                          className="min-h-11 px-3 rounded-lg border border-border text-text-muted text-sm font-body hover:text-text transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                      {priceError && (
                        <p role="alert" className="text-xs text-red-400 font-body">
                          {priceError}
                        </p>
                      )}
                    </div>
                  ) : (
                    <button
                      onClick={() => startEditPrice(o)}
                      aria-label={`Edit price for ${o.name}`}
                      className="min-h-11 text-left text-leather-light hover:text-leather font-semibold transition-colors"
                    >
                      {Number(o.price) === 0
                        ? "Custom Quote"
                        : `$${Number(o.price).toFixed(2)}`}
                    </button>
                  )}
                </td>
                <td className="px-4 py-3 text-text-muted hidden sm:table-cell">
                  {o.unit}
                </td>
                <td className="px-1 sm:px-4 py-1 text-center">
                  {/* 44px hit area around the small switch */}
                  <button
                    onClick={() => toggleActive(o.id, !o.active)}
                    disabled={toggling === o.id}
                    role="switch"
                    aria-checked={o.active}
                    aria-label={`${o.name} is ${o.active ? "active" : "disabled"}`}
                    className="inline-flex items-center justify-center w-11 h-11 disabled:opacity-60"
                  >
                    <span
                      style={{ transition: "background-color 0.2s" }}
                      className={`relative inline-flex items-center w-9 h-5 rounded-full shrink-0 ${o.active ? "bg-leather" : "bg-border"}`}
                    >
                      <span
                        style={{
                          transition: "transform 0.2s",
                          transform: o.active
                            ? "translateX(18px)"
                            : "translateX(2px)",
                        }}
                        className="block w-4 h-4 bg-white rounded-full shadow"
                      />
                    </span>
                  </button>
                </td>
                <td className="px-3 sm:px-4 py-1 text-right">
                  {confirmDelete === o.id ? (
                    <span className="inline-flex flex-wrap items-center justify-end gap-1">
                      <button
                        onClick={() => deleteOffering(o.id)}
                        disabled={deleting === o.id}
                        className="min-h-11 px-3 text-sm text-red-400 hover:text-red-300 font-body disabled:opacity-50"
                      >
                        {deleting === o.id ? "Deleting..." : "Confirm"}
                      </button>
                      <button
                        onClick={() => setConfirmDelete(null)}
                        disabled={deleting === o.id}
                        className="min-h-11 px-3 text-sm text-text-muted hover:text-text font-body"
                      >
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <button
                      onClick={() => setConfirmDelete(o.id)}
                      aria-label={`Delete ${o.name}`}
                      className="min-h-11 px-3 text-sm text-text-faint hover:text-red-400 font-body transition-colors"
                    >
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add new */}
      <div className="border border-border rounded-xl p-5">
        <p className="text-sm font-semibold text-text font-body mb-4">
          Add New Offering
        </p>
        <div className="flex flex-col gap-3">
          <Input
            label="Name *"
            id="oname"
            value={newForm.name}
            onChange={(e) =>
              setNewForm((f) => ({ ...f, name: e.target.value }))
            }
            placeholder="Custom Bifold Wallet"
          />
          <Textarea
            label="Description"
            id="odesc"
            value={newForm.description}
            onChange={(e) =>
              setNewForm((f) => ({ ...f, description: e.target.value }))
            }
            placeholder="Short product description..."
            rows={2}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Price ($)"
              id="oprice"
              type="number"
              min="0"
              step="0.01"
              value={newForm.price}
              onChange={(e) =>
                setNewForm((f) => ({ ...f, price: e.target.value }))
              }
              placeholder="0.00"
            />
            <Input
              label="Unit"
              id="ounit"
              value={newForm.unit}
              onChange={(e) =>
                setNewForm((f) => ({ ...f, unit: e.target.value }))
              }
              placeholder="each"
            />
          </div>
          <Button size="sm" onClick={addOffering} disabled={adding}>
            {adding ? "Adding..." : "Add Offering"}
          </Button>
        </div>
      </div>
    </div>
  );
}
