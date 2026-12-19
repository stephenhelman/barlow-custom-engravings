"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { EmailAlertBadge } from "@/components/admin/EmailAlertBadge";
import type { OrderWithItem, OrderStatus } from "@/types";

const STATUS_COLORS: Record<OrderStatus, string> = {
  NEW: "bg-blue-900/50 text-blue-300 border-blue-800/60",
  QUOTED: "bg-yellow-900/50 text-yellow-300 border-yellow-800/60",
  IN_PROGRESS: "bg-purple-900/50 text-purple-300 border-purple-800/60",
  COMPLETED: "bg-green-900/50 text-green-300 border-green-800/60",
  PAID: "bg-emerald-900/50 text-emerald-300 border-emerald-800/60",
  CANCELLED: "bg-text-faint/30 text-text-muted border-text-faint/30",
};

const ALL_STATUSES: OrderStatus[] = ["NEW", "QUOTED", "IN_PROGRESS", "COMPLETED", "PAID", "CANCELLED"];

export function OrdersTable({
  orders,
  activeStatus,
}: {
  orders: OrderWithItem[];
  activeStatus?: string;
}) {
  const router = useRouter();
  const [updating, setUpdating] = useState<string | null>(null);
  // Status shown while a change is in flight or after it is confirmed; falls back to the server value
  const [statuses, setStatuses] = useState<Record<string, OrderStatus>>({});

  const statusOf = (order: OrderWithItem): OrderStatus => statuses[order.id] ?? (order.status as OrderStatus);

  async function updateStatus(id: string, previous: OrderStatus, next: OrderStatus) {
    if (next === previous) return;
    setUpdating(id);
    setStatuses((s) => ({ ...s, [id]: next }));
    try {
      const res = await fetch(`/api/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!res.ok) {
        setStatuses((s) => ({ ...s, [id]: previous }));
        toast.error(`Status not changed (HTTP ${res.status})`);
        return;
      }
      toast.success("Status updated");
      router.refresh();
    } catch {
      setStatuses((s) => ({ ...s, [id]: previous }));
      toast.error("Could not reach the server. Status not changed.");
    } finally {
      setUpdating(null);
    }
  }

  return (
    <>
      {/* Status filter tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        <Link
          href="/admin/dashboard"
          className={`px-3 py-1.5 rounded text-xs font-body font-medium border transition-colors ${
            !activeStatus
              ? "bg-leather/15 text-leather-light border-leather/30"
              : "border-border text-text-muted hover:text-text"
          }`}
        >
          All
        </Link>
        {ALL_STATUSES.map((s) => (
          <Link
            key={s}
            href={`/admin/dashboard?status=${s}`}
            className={`px-3 py-1.5 rounded text-xs font-body font-medium border transition-colors ${
              activeStatus === s
                ? "bg-leather/15 text-leather-light border-leather/30"
                : "border-border text-text-muted hover:text-text"
            }`}
          >
            {s.replace("_", " ")}
          </Link>
        ))}
      </div>

      {orders.length === 0 ? (
        <div className="py-16 text-center text-text-muted font-body text-sm">No orders found.</div>
      ) : (
        <>
        {/* Phones: stacked cards. The status control sits outside the link so changing it never opens the order. */}
        <ul className="md:hidden flex flex-col gap-3">
          {orders.map((order) => {
            const status = statusOf(order);
            return (
              <li key={order.id} className="bg-surface border border-border rounded-xl overflow-hidden">
                <Link
                  href={`/admin/orders/${order.id}`}
                  className="flex items-start gap-3 p-3 hover:bg-surface-raised transition-colors"
                >
                  {order.referenceItem?.images[0] ? (
                    <Image
                      src={order.referenceItem.images[0]}
                      alt={order.referenceItem.title}
                      width={56}
                      height={56}
                      className="w-14 h-14 object-cover rounded border border-border shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded border border-border bg-surface-raised shrink-0" aria-hidden="true" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-text font-medium font-body truncate">{order.customerName}</p>
                    <p className="text-text-muted text-sm font-body truncate">{order.productType}</p>
                    {order.adminEmailError && (
                      <p className="mt-1"><EmailAlertBadge /></p>
                    )}
                    <p className="text-text-faint text-xs font-body mt-0.5">
                      {new Date(order.createdAt).toLocaleDateString()}
                      {order.referenceItem ? ` · Ref: ${order.referenceItem.title}` : ""}
                    </p>
                  </div>
                  <span className="text-leather text-sm font-body self-center shrink-0" aria-hidden="true">→</span>
                </Link>
                <div className="px-3 pb-3">
                  <label htmlFor={`status-${order.id}`} className="sr-only">
                    Status for {order.customerName}
                  </label>
                  <select
                    id={`status-${order.id}`}
                    value={status}
                    disabled={updating === order.id}
                    onChange={(e) => updateStatus(order.id, status, e.target.value as OrderStatus)}
                    className={`w-full min-h-11 text-sm font-body px-3 rounded border cursor-pointer bg-transparent transition-colors disabled:opacity-60 ${STATUS_COLORS[status]}`}
                  >
                    {ALL_STATUSES.map((s) => (
                      <option key={s} value={s} className="bg-surface text-text">
                        {s.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                </div>
              </li>
            );
          })}
        </ul>

        {/* Tablet and desktop: table */}
        <div className="hidden md:block rounded-xl border border-border overflow-hidden">
          <table className="w-full text-sm font-body">
            <thead>
              <tr className="bg-surface-raised text-text-muted text-xs uppercase tracking-wider">
                <th className="px-4 py-3 text-left font-semibold">Customer</th>
                <th className="px-4 py-3 text-left font-semibold hidden sm:table-cell">Product</th>
                <th className="px-4 py-3 text-left font-semibold">Status</th>
                <th className="px-4 py-3 text-left font-semibold hidden md:table-cell">Ref</th>
                <th className="px-4 py-3 text-left font-semibold hidden lg:table-cell">Date</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.map((order) => (
                <tr
                  key={order.id}
                  className="bg-surface hover:bg-surface-raised transition-colors cursor-pointer"
                  onClick={() => router.push(`/admin/orders/${order.id}`)}
                >
                  <td className="px-4 py-3">
                    <p className="text-text font-medium">{order.customerName}</p>
                    <p className="text-text-faint text-xs">{order.customerEmail}</p>
                    {order.adminEmailError && (
                      <p className="mt-1"><EmailAlertBadge /></p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-text-muted hidden sm:table-cell">
                    {order.productType}
                  </td>
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <select
                      value={statusOf(order)}
                      disabled={updating === order.id}
                      aria-label={`Status for ${order.customerName}`}
                      onChange={(e) => updateStatus(order.id, statusOf(order), e.target.value as OrderStatus)}
                      className={`text-xs font-body px-2 py-1 rounded border cursor-pointer bg-transparent transition-colors ${STATUS_COLORS[statusOf(order)]}`}
                    >
                      {ALL_STATUSES.map((s) => (
                        <option key={s} value={s} className="bg-surface text-text">
                          {s.replace("_", " ")}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell">
                    {order.referenceItem?.images[0] && (
                      <Image
                        src={order.referenceItem.images[0]}
                        alt={order.referenceItem.title}
                        width={32}
                        height={32}
                        className="w-8 h-8 object-cover rounded"
                      />
                    )}
                  </td>
                  <td className="px-4 py-3 text-text-faint text-xs hidden lg:table-cell">
                    {new Date(order.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                    <Link
                      href={`/admin/orders/${order.id}`}
                      className="text-leather hover:text-leather-light text-xs font-medium transition-colors"
                    >
                      View →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
    </>
  );
}
