"use client";

import React, { useState } from "react";
import { PackageSearch, AlertCircle } from "lucide-react";
import {
  formatDate,
  formatPkr,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
} from "@/lib/format";
import { trackOrderFS } from "@/lib/firestoreStore";

interface TrackedOrder {
  order_number: string;
  order_status: string;
  payment_method: string;
  payment_status: string;
  payment_reference?: string;
  city: string;
  province: string;
  subtotal_pkr: number;
  shipping_pkr: number;
  total_pkr: number;
  tracking_note: string;
  created_at: string;
  items: {
    id: string;
    product_name: string;
    variant_label: string;
    quantity: number;
    line_total_pkr: number;
  }[];
}

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setOrder(null);
    try {
      // Check capability-keyed Firestore tracking projection first
      try {
        const cloudOrder = await trackOrderFS(orderNumber, phone);
        if (cloudOrder) {
          setOrder(cloudOrder);
          setLoading(false);
          return;
        }
      } catch {
        // Fall through to server lookup
      }

      const res = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_number: orderNumber, phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Order not found.");
      } else {
        setOrder(data.order);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 sm:py-20">
      <div className="text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4F9FC] text-[#167BC0]">
          <PackageSearch className="h-7 w-7" />
        </div>
        <h1 className="mt-4 font-display text-3xl font-semibold text-[#102B50] sm:text-4xl">
          Track Your Order
        </h1>
        <p className="mt-2 text-sm text-[#64748B]">
          Enter your BRINZAA order number and the mobile number used during
          checkout.
        </p>
      </div>

      <form
        onSubmit={handleTrack}
        className="mt-8 rounded-3xl border border-slate-200/70 bg-[#F4F9FC] p-6 sm:p-8"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#172B49]">
              Order Number *
            </label>
            <input
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="e.g. BRZ-261223-1234"
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#167BC0]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#172B49]">
              Mobile Number *
            </label>
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0300-1234567"
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#167BC0]"
            />
          </div>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-5 w-full rounded-full bg-[#102B50] px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-[#167BC0] disabled:opacity-60"
        >
          {loading ? "Checking Status..." : "Check Order Status"}
        </button>
      </form>

      {order && (
        <div className="mt-8 rounded-3xl border border-slate-200/70 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Order Number
              </p>
              <p className="text-xl font-bold tabular-nums text-[#102B50]">
                {order.order_number}
              </p>
            </div>
            <span
              className={`rounded-full border px-4 py-1.5 text-xs font-semibold ${
                ORDER_STATUS_META[order.order_status]?.className ||
                "bg-slate-100 text-slate-700"
              }`}
            >
              {ORDER_STATUS_META[order.order_status]?.label ||
                order.order_status}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <div>
              <p className="text-xs text-[#64748B]">Placed On</p>
              <p className="font-semibold text-[#102B50]">
                {formatDate(order.created_at)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Destination</p>
              <p className="font-semibold text-[#102B50]">
                {order.city}, {order.province}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Payment</p>
              <p className="font-semibold text-[#102B50]">
                {PAYMENT_METHOD_LABELS[order.payment_method] ||
                  order.payment_method}
              </p>
              <p className="text-[11px] text-[#64748B]">
                {PAYMENT_STATUS_META[order.payment_status]?.label ||
                  order.payment_status}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Total</p>
              <p className="font-bold tabular-nums text-[#102B50]">
                {formatPkr(order.total_pkr)}
              </p>
            </div>
          </div>

          {order.payment_reference && (
            <p className="mt-3 text-xs tabular-nums text-[#64748B]">
              Transfer Reference / TID:{" "}
              <span className="font-semibold text-[#102B50]">
                {order.payment_reference}
              </span>
            </p>
          )}

          {order.tracking_note && (
            <div className="mt-4 rounded-2xl bg-[#F4F9FC] p-4 text-sm text-[#172B49]">
              <span className="font-bold text-[#102B50]">Delivery Update:</span>{" "}
              {order.tracking_note}
            </div>
          )}

          <ul className="mt-5 divide-y divide-slate-100 border-t border-slate-100 text-sm">
            {order.items.map((item) => (
              <li key={item.id} className="flex justify-between py-3">
                <span>
                  {item.product_name} ({item.variant_label}) × {item.quantity}
                </span>
                <span className="font-bold tabular-nums text-[#102B50]">
                  {formatPkr(item.line_total_pkr)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
