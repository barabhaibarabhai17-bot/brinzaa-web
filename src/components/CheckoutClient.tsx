"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Banknote,
  CreditCard,
  Lock,
  ShoppingBag,
} from "lucide-react";
import { useCart } from "./CartContext";
import { formatPkr, PAKISTAN_PROVINCES } from "@/lib/format";

interface CheckoutClientProps {
  shippingFeePkr: number;
  freeShippingThresholdPkr: number;
  onlineGatewayConfigured: boolean;
  onlineGatewayMessage: string;
}

export function CheckoutClient({
  shippingFeePkr,
  freeShippingThresholdPkr,
  onlineGatewayConfigured,
  onlineGatewayMessage,
}: CheckoutClientProps) {
  const router = useRouter();
  const { items, subtotalPkr, clearCart, isHydrated } = useCart();

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [province, setProvince] = useState<string>(PAKISTAN_PROVINCES[0]);
  const [city, setCity] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "online">("cod");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isHydrated) {
    return (
      <div className="py-16 text-center text-sm text-[#64748B]">
        Preparing checkout...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-200 bg-[#F4F9FC]/60 px-6 py-20 text-center">
        <ShoppingBag className="mx-auto h-10 w-10 text-[#167BC0]" />
        <h2 className="mt-4 text-xl font-bold text-[#102B50]">
          Your cart is empty
        </h2>
        <p className="mt-1.5 text-sm text-[#64748B]">
          Add products to your cart before proceeding to checkout.
        </p>
        <Link
          href="/shop"
          className="mt-6 inline-flex rounded-full bg-[#102B50] px-7 py-3 text-sm font-bold text-white hover:bg-[#167BC0]"
        >
          Go to Shop
        </Link>
      </div>
    );
  }

  const qualifiesFree =
    freeShippingThresholdPkr > 0 && subtotalPkr >= freeShippingThresholdPkr;
  const shipping = qualifiesFree ? 0 : shippingFeePkr;
  const total = subtotalPkr + shipping;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (paymentMethod === "online" && !onlineGatewayConfigured) {
      setError(
        "Online payment gateway credentials are not yet configured. Please select Cash on Delivery to complete your order."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: customerName,
          customer_phone: customerPhone,
          customer_email: customerEmail,
          province,
          city,
          address_line: addressLine,
          postal_code: postalCode,
          order_notes: orderNotes,
          payment_method: paymentMethod,
          items: items.map((item) => ({
            product_id: item.productId,
            variant_id: item.variantId,
            quantity: item.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not place your order. Please try again.");
        setSubmitting(false);
        return;
      }

      if (paymentMethod === "online") {
        const payRes = await fetch("/api/payments/initiate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ order_number: data.order.order_number }),
        });
        const payData = await payRes.json();
        if (!payRes.ok || !payData.redirectUrl) {
          setError(
            payData.error ||
              "Online payment could not be initialized. Your order remains pending payment."
          );
          setSubmitting(false);
          return;
        }
        clearCart();
        window.location.href = payData.redirectUrl;
        return;
      }

      clearCart();
      router.push(
        `/order-confirmation/${encodeURIComponent(data.order.order_number)}`
      );
    } catch {
      setError("Network error. Please check your connection and try again.");
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 gap-10 lg:grid-cols-12"
    >
      {/* Left: Customer & Delivery Details */}
      <div className="space-y-6 lg:col-span-7">
        <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-extrabold text-[#102B50]">
            Delivery Information
          </h2>
          <p className="mt-1 text-xs text-[#64748B]">
            Guest checkout is enabled — no account is required to place an
            order.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-bold text-[#172B49]">
                Full Name *
              </label>
              <input
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Muhammad Ali"
                className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#172B49]">
                Mobile Number *
              </label>
              <input
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="0300-1234567"
                className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#172B49]">
                Email Address (optional)
              </label>
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#172B49]">
                Province *
              </label>
              <select
                required
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0] focus:bg-white"
              >
                {PAKISTAN_PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#172B49]">
                City *
              </label>
              <input
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Lahore, Karachi, Islamabad"
                className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0] focus:bg-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-bold text-[#172B49]">
                Complete Delivery Address *
              </label>
              <textarea
                required
                rows={2}
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                placeholder="House / Street / Block / Sector / Landmark"
                className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#172B49]">
                Postal Code (optional)
              </label>
              <input
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="e.g. 54000"
                className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0] focus:bg-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-bold text-[#172B49]">
                Order Notes (optional)
              </label>
              <input
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="Delivery instructions or preferred timing"
                className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0] focus:bg-white"
              />
            </div>
          </div>
        </div>

        {/* Payment Method */}
        <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-extrabold text-[#102B50]">
            Payment Method
          </h2>
          <div className="mt-5 space-y-3">
            <label
              className={`flex cursor-pointer items-start gap-3.5 rounded-2xl border p-4 transition ${
                paymentMethod === "cod"
                  ? "border-[#167BC0] bg-[#F4F9FC]"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <input
                type="radio"
                name="paymentMethod"
                value="cod"
                checked={paymentMethod === "cod"}
                onChange={() => setPaymentMethod("cod")}
                className="mt-1 accent-[#167BC0]"
              />
              <Banknote className="mt-0.5 h-5 w-5 shrink-0 text-[#167BC0]" />
              <div>
                <p className="text-sm font-bold text-[#102B50]">
                  Cash on Delivery (COD)
                </p>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Pay in cash when your BRINZAA order arrives at your doorstep.
                  Order starts in pending confirmation status.
                </p>
              </div>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-3.5 rounded-2xl border p-4 transition ${
                paymentMethod === "online"
                  ? "border-[#167BC0] bg-[#F4F9FC]"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <input
                type="radio"
                name="paymentMethod"
                value="online"
                checked={paymentMethod === "online"}
                onChange={() => setPaymentMethod("online")}
                className="mt-1 accent-[#167BC0]"
              />
              <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-[#167BC0]" />
              <div>
                <p className="text-sm font-bold text-[#102B50]">
                  Online Payment
                  {!onlineGatewayConfigured && (
                    <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                      Pending Gateway Setup
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  {onlineGatewayConfigured
                    ? "Securely redirected to the configured Pakistani payment gateway with server-side webhook verification."
                    : onlineGatewayMessage}
                </p>
              </div>
            </label>
          </div>
        </div>
      </div>

      {/* Right: Order Summary */}
      <aside className="lg:col-span-5">
        <div className="sticky top-28 rounded-3xl border border-slate-100 bg-[#F4F9FC] p-6 sm:p-8">
          <h2 className="text-xl font-extrabold text-[#102B50]">
            Order Summary
          </h2>

          <ul className="mt-5 divide-y divide-slate-200/80">
            {items.map((item) => (
              <li
                key={item.variantId}
                className="flex items-center justify-between gap-3 py-3.5 text-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={item.imageUrl || "/images/brinzaa-packshot.jpg"}
                    alt={item.productName}
                    className="h-12 w-12 shrink-0 rounded-xl bg-white object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#102B50]">
                      {item.productName}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {item.variantLabel} × {item.quantity}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 font-bold text-[#102B50]">
                  {formatPkr(item.pricePkr * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 space-y-2.5 border-t border-slate-200 pt-4 text-sm">
            <div className="flex justify-between text-[#64748B]">
              <span>Subtotal</span>
              <span className="font-semibold text-[#172B49]">
                {formatPkr(subtotalPkr)}
              </span>
            </div>
            <div className="flex justify-between text-[#64748B]">
              <span>Shipping</span>
              <span className="font-semibold text-[#172B49]">
                {shipping === 0 ? "Free" : formatPkr(shipping)}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-3 text-lg font-extrabold text-[#102B50]">
              <span>Total</span>
              <span>{formatPkr(total)}</span>
            </div>
          </div>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-2xl bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-[#102B50] px-6 py-4 text-sm font-bold text-white shadow-lg shadow-[#102B50]/15 transition hover:bg-[#167BC0] disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            {submitting
              ? "Placing Order..."
              : `Place Order (${formatPkr(total)})`}
          </button>

          <p className="mt-3 text-center text-[11px] text-[#64748B]">
            We never store payment card numbers. Prices and stock availability
            are verified server-side upon order submission.
          </p>
        </div>
      </aside>
    </form>
  );
}
