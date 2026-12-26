"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Banknote,
  Building2,
  Check,
  Copy,
  CreditCard,
  Lock,
  ShoppingBag,
  Smartphone,
} from "lucide-react";
import { useCart } from "./CartContext";
import { formatPkr, PAKISTAN_PROVINCES } from "@/lib/format";
import { createOrderFS, getPublicSettingsFS } from "@/lib/firestoreStore";
import type { Order, PaymentMethod, SiteSettings } from "@/types";

interface CheckoutClientProps {
  initialSettings: SiteSettings;
  onlineGatewayConfigured: boolean;
  onlineGatewayMessage: string;
}

export function CheckoutClient({
  initialSettings,
  onlineGatewayConfigured,
  onlineGatewayMessage,
}: CheckoutClientProps) {
  const router = useRouter();
  const { items, subtotalPkr, clearCart, isHydrated } = useCart();

  const [settings, setSettings] = useState<SiteSettings>(initialSettings);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [province, setProvince] = useState<string>(PAKISTAN_PROVINCES[0]);
  const [city, setCity] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod");
  const [paymentReference, setPaymentReference] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getPublicSettingsFS()
      .then((cloudSettings) => {
        if (active && cloudSettings) {
          setSettings(cloudSettings);
        }
      })
      .catch(() => {
        // Keep server-rendered initial settings if cloud store is not yet seeded
      });
    return () => {
      active = false;
    };
  }, []);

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
        <h2 className="mt-4 font-display text-2xl font-semibold text-[#102B50]">
          Your cart is empty
        </h2>
        <p className="mt-1.5 text-sm text-[#64748B]">
          Add products to your cart before proceeding to checkout.
        </p>
        <Link
          href="/shop"
          className="mt-6 inline-flex rounded-full bg-[#102B50] px-7 py-3 text-sm font-semibold text-white transition hover:bg-[#167BC0]"
        >
          Go to Shop
        </Link>
      </div>
    );
  }

  const shippingFeePkr = Number(settings.shipping_fee_pkr || 0);
  const freeShippingThresholdPkr = Number(
    settings.free_shipping_threshold_pkr || 0
  );
  const qualifiesFree =
    freeShippingThresholdPkr > 0 && subtotalPkr >= freeShippingThresholdPkr;
  const shipping = qualifiesFree ? 0 : shippingFeePkr;
  const total = subtotalPkr + shipping;

  const jazzcashAvailable = Boolean(
    settings.jazzcash_enabled && settings.jazzcash_number?.trim()
  );
  const easypaisaAvailable = Boolean(
    settings.easypaisa_enabled && settings.easypaisa_number?.trim()
  );
  const bankAvailable = Boolean(
    settings.bank_enabled &&
      (settings.bank_account?.trim() || settings.bank_iban?.trim())
  );

  const handleCopy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (paymentMethod === "online" && !onlineGatewayConfigured) {
      setError(
        "Online card gateway credentials are not yet configured. Please choose Cash on Delivery or an enabled transfer method."
      );
      return;
    }

    if (
      (paymentMethod === "jazzcash" ||
        paymentMethod === "easypaisa" ||
        paymentMethod === "bank_transfer") &&
      paymentReference.trim().length < 4
    ) {
      setError(
        "Please enter your Transaction ID (TID) or transfer reference so our team can verify your payment."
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
          payment_reference:
            paymentMethod === "cod" || paymentMethod === "online"
              ? ""
              : paymentReference.trim(),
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

      const createdOrder: Order = data.order;

      // Persist order and capability-keyed tracking projection in Cloud Firestore
      try {
        await createOrderFS({
          ...createdOrder,
          payment_reference:
            paymentMethod === "cod" || paymentMethod === "online"
              ? createdOrder.payment_reference || ""
              : paymentReference.trim(),
        });
      } catch (cloudErr) {
        console.error("Cloud order backup error:", cloudErr);
      }

      if (paymentMethod === "online") {
        const payRes = await fetch("/api/payments/initiate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ order_number: createdOrder.order_number }),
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
        `/order-confirmation/${encodeURIComponent(createdOrder.order_number)}`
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
        <div className="rounded-3xl border border-slate-200/70 bg-white p-6 sm:p-8">
          <h2 className="font-display text-2xl font-semibold text-[#102B50]">
            Delivery Information
          </h2>
          <p className="mt-1 text-xs text-[#64748B]">
            Guest checkout is enabled — no account is required to place an
            order.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-[#172B49]">
                Full Name *
              </label>
              <input
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Muhammad Ali"
                className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none transition focus:border-[#167BC0] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#172B49]">
                Mobile Number *
              </label>
              <input
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="0300-1234567"
                className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none transition focus:border-[#167BC0] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#172B49]">
                Email Address (optional)
              </label>
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none transition focus:border-[#167BC0] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#172B49]">
                Province *
              </label>
              <select
                required
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none transition focus:border-[#167BC0] focus:bg-white"
              >
                {PAKISTAN_PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#172B49]">
                City *
              </label>
              <input
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Lahore, Karachi, Islamabad"
                className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none transition focus:border-[#167BC0] focus:bg-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-[#172B49]">
                Complete Delivery Address *
              </label>
              <textarea
                required
                rows={2}
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                placeholder="House / Street / Block / Sector / Landmark"
                className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none transition focus:border-[#167BC0] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#172B49]">
                Postal Code (optional)
              </label>
              <input
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="e.g. 54000"
                className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none transition focus:border-[#167BC0] focus:bg-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-[#172B49]">
                Order Notes (optional)
              </label>
              <input
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="Delivery instructions or preferred timing"
                className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none transition focus:border-[#167BC0] focus:bg-white"
              />
            </div>
          </div>
        </div>

        {/* Payment Method */}
        <div className="rounded-3xl border border-slate-200/70 bg-white p-6 sm:p-8">
          <h2 className="font-display text-2xl font-semibold text-[#102B50]">
            Payment Method
          </h2>
          <p className="mt-1 text-xs text-[#64748B]">
            Choose your preferred payment option for Pakistan nationwide
            delivery.
          </p>

          <div className="mt-5 space-y-3">
            {/* COD */}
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
                onChange={() => {
                  setPaymentMethod("cod");
                  setError(null);
                }}
                className="mt-1 accent-[#167BC0]"
              />
              <Banknote className="mt-0.5 h-5 w-5 shrink-0 text-[#167BC0]" />
              <div>
                <p className="text-sm font-bold text-[#102B50]">
                  Cash on Delivery (COD)
                </p>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Pay in cash when your BRINZAA order arrives at your doorstep.
                </p>
              </div>
            </label>

            {/* JazzCash */}
            {jazzcashAvailable && (
              <div
                className={`rounded-2xl border p-4 transition ${
                  paymentMethod === "jazzcash"
                    ? "border-[#167BC0] bg-[#F4F9FC]"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <label className="flex cursor-pointer items-start gap-3.5">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="jazzcash"
                    checked={paymentMethod === "jazzcash"}
                    onChange={() => {
                      setPaymentMethod("jazzcash");
                      setError(null);
                    }}
                    className="mt-1 accent-[#167BC0]"
                  />
                  <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-[#167BC0]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#102B50]">
                      JazzCash Transfer
                    </p>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      Transfer the total to our JazzCash wallet and enter your
                      Transaction ID (TID) for confirmation.
                    </p>
                  </div>
                </label>

                {paymentMethod === "jazzcash" && (
                  <div className="mt-4 space-y-3 border-t border-slate-200/80 pt-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3.5 border border-slate-200/70">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                          Account Title: {settings.jazzcash_title || "BRINZAA"}
                        </p>
                        <p className="mt-0.5 text-sm font-bold tabular-nums text-[#102B50]">
                          {settings.jazzcash_number}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(settings.jazzcash_number || "", "jc")
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-[#102B50] hover:border-[#167BC0]"
                      >
                        {copiedKey === "jc" ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy Number
                          </>
                        )}
                      </button>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-[#172B49]">
                        JazzCash Transaction ID (TID) *
                      </label>
                      <input
                        required
                        value={paymentReference}
                        onChange={(e) => setPaymentReference(e.target.value)}
                        placeholder="e.g. 012345678901"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#167BC0]"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* EasyPaisa */}
            {easypaisaAvailable && (
              <div
                className={`rounded-2xl border p-4 transition ${
                  paymentMethod === "easypaisa"
                    ? "border-[#167BC0] bg-[#F4F9FC]"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <label className="flex cursor-pointer items-start gap-3.5">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="easypaisa"
                    checked={paymentMethod === "easypaisa"}
                    onChange={() => {
                      setPaymentMethod("easypaisa");
                      setError(null);
                    }}
                    className="mt-1 accent-[#167BC0]"
                  />
                  <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-[#167BC0]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#102B50]">
                      EasyPaisa Transfer
                    </p>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      Send the exact order total to our EasyPaisa account and
                      provide your Transaction ID (TID).
                    </p>
                  </div>
                </label>

                {paymentMethod === "easypaisa" && (
                  <div className="mt-4 space-y-3 border-t border-slate-200/80 pt-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3.5 border border-slate-200/70">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                          Account Title: {settings.easypaisa_title || "BRINZAA"}
                        </p>
                        <p className="mt-0.5 text-sm font-bold tabular-nums text-[#102B50]">
                          {settings.easypaisa_number}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(settings.easypaisa_number || "", "ep")
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-[#102B50] hover:border-[#167BC0]"
                      >
                        {copiedKey === "ep" ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy Number
                          </>
                        )}
                      </button>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-[#172B49]">
                        EasyPaisa Transaction ID (TID) *
                      </label>
                      <input
                        required
                        value={paymentReference}
                        onChange={(e) => setPaymentReference(e.target.value)}
                        placeholder="e.g. 98765432101"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#167BC0]"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Bank Transfer */}
            {bankAvailable && (
              <div
                className={`rounded-2xl border p-4 transition ${
                  paymentMethod === "bank_transfer"
                    ? "border-[#167BC0] bg-[#F4F9FC]"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <label className="flex cursor-pointer items-start gap-3.5">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="bank_transfer"
                    checked={paymentMethod === "bank_transfer"}
                    onChange={() => {
                      setPaymentMethod("bank_transfer");
                      setError(null);
                    }}
                    className="mt-1 accent-[#167BC0]"
                  />
                  <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-[#167BC0]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#102B50]">
                      Direct Bank Transfer
                    </p>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      Transfer via Raast or IBFT from any Pakistani banking app
                      and enter your reference number.
                    </p>
                  </div>
                </label>

                {paymentMethod === "bank_transfer" && (
                  <div className="mt-4 space-y-3 border-t border-slate-200/80 pt-4 text-xs">
                    <div className="space-y-2 rounded-xl bg-white p-3.5 border border-slate-200/70">
                      <div className="flex justify-between gap-3">
                        <span className="text-[#64748B]">Bank</span>
                        <span className="font-semibold text-[#102B50]">
                          {settings.bank_name || "Pakistan Bank"}
                        </span>
                      </div>
                      <div className="flex justify-between gap-3">
                        <span className="text-[#64748B]">Account Title</span>
                        <span className="font-semibold text-[#102B50]">
                          {settings.bank_title || "BRINZAA"}
                        </span>
                      </div>
                      {settings.bank_account && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#64748B]">Account No.</span>
                          <div className="flex items-center gap-2">
                            <span className="font-bold tabular-nums text-[#102B50]">
                              {settings.bank_account}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy(settings.bank_account || "", "acct")
                              }
                              className="text-[#167BC0] hover:underline"
                            >
                              {copiedKey === "acct" ? "Copied" : "Copy"}
                            </button>
                          </div>
                        </div>
                      )}
                      {settings.bank_iban && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#64748B]">IBAN</span>
                          <div className="flex items-center gap-2">
                            <span className="font-bold tabular-nums text-[#102B50] break-all">
                              {settings.bank_iban}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy(settings.bank_iban || "", "iban")
                              }
                              className="shrink-0 text-[#167BC0] hover:underline"
                            >
                              {copiedKey === "iban" ? "Copied" : "Copy"}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-[#172B49]">
                        Bank Transfer Reference / TID *
                      </label>
                      <input
                        required
                        value={paymentReference}
                        onChange={(e) => setPaymentReference(e.target.value)}
                        placeholder="e.g. RAAST / STAN / Transaction Ref"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#167BC0]"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Online Card / Gateway Adapter */}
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
                onChange={() => {
                  setPaymentMethod("online");
                  setError(null);
                }}
                className="mt-1 accent-[#167BC0]"
              />
              <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-[#167BC0]" />
              <div>
                <p className="text-sm font-bold text-[#102B50]">
                  Online Card / Gateway
                  {!onlineGatewayConfigured && (
                    <span className="ml-2 text-[11px] font-medium text-amber-700">
                      · Merchant Setup Required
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
        <div className="sticky top-28 rounded-3xl border border-slate-200/70 bg-[#F4F9FC] p-6 sm:p-8">
          <h2 className="font-display text-2xl font-semibold text-[#102B50]">
            Order Summary
          </h2>

          <ul className="mt-5 divide-y divide-slate-200/80">
            {items.map((item) => (
              <li
                key={item.variantId}
                className="flex items-center justify-between gap-3 py-3.5 text-sm"
              >
                <div className="flex min-w-0 items-center gap-3">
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
                <span className="shrink-0 font-bold tabular-nums text-[#102B50]">
                  {formatPkr(item.pricePkr * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 space-y-2.5 border-t border-slate-200 pt-4 text-sm">
            <div className="flex justify-between text-[#64748B]">
              <span>Subtotal</span>
              <span className="font-semibold tabular-nums text-[#172B49]">
                {formatPkr(subtotalPkr)}
              </span>
            </div>
            <div className="flex justify-between text-[#64748B]">
              <span>Shipping</span>
              <span className="font-semibold tabular-nums text-[#172B49]">
                {shipping === 0 ? "Free" : formatPkr(shipping)}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-3 text-lg font-extrabold text-[#102B50]">
              <span>Total</span>
              <span className="tabular-nums">{formatPkr(total)}</span>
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
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-[#102B50] px-6 py-4 text-sm font-semibold text-white shadow-lg shadow-[#102B50]/12 transition hover:bg-[#167BC0] disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            {submitting
              ? "Placing Order..."
              : `Place Order (${formatPkr(total)})`}
          </button>

          <p className="mt-3 text-center text-[11px] text-[#64748B]">
            We never store payment card numbers. Prices and stock availability
            are verified upon order submission.
          </p>
        </div>
      </aside>
    </form>
  );
}
