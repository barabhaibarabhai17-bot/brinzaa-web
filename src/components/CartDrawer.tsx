"use client";

import React from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2, X, ArrowRight } from "lucide-react";
import { useCart } from "./CartContext";
import { formatPkr } from "@/lib/format";

interface CartDrawerProps {
  shippingFeePkr: number;
  freeShippingThresholdPkr: number;
}

export function CartDrawer({
  shippingFeePkr,
  freeShippingThresholdPkr,
}: CartDrawerProps) {
  const { items, isOpen, closeCart, subtotalPkr, updateQuantity, removeItem } =
    useCart();

  if (!isOpen) return null;

  const qualifiesFree =
    freeShippingThresholdPkr > 0 && subtotalPkr >= freeShippingThresholdPkr;
  const shipping = items.length === 0 || qualifiesFree ? 0 : shippingFeePkr;
  const total = subtotalPkr + shipping;
  const remainingForFree = Math.max(0, freeShippingThresholdPkr - subtotalPkr);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
    >
      <div
        className="fixed inset-0 bg-[#102B50]/40 backdrop-blur-[2px] transition-opacity"
        onClick={closeCart}
      />

      <div className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#167BC0]" />
            <h2 className="text-lg font-bold text-[#102B50]">Your Cart</h2>
            <span className="rounded-full bg-[#F4F9FC] px-2.5 py-0.5 text-xs font-semibold text-[#167BC0]">
              {items.reduce((sum, i) => sum + i.quantity, 0)}
            </span>
          </div>
          <button
            type="button"
            onClick={closeCart}
            aria-label="Close cart"
            className="rounded-full p-2 text-slate-500 transition hover:bg-[#F4F9FC] hover:text-[#102B50]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Shipping threshold progress */}
        {items.length > 0 && freeShippingThresholdPkr > 0 && (
          <div className="border-b border-slate-100 bg-[#F4F9FC] px-6 py-3">
            <p className="text-xs font-medium text-[#172B49]">
              {qualifiesFree
                ? "Your order qualifies for free delivery."
                : `Add ${formatPkr(remainingForFree)} more to qualify for free delivery.`}
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-[#167BC0] transition-all duration-300"
                style={{
                  width: `${Math.min(100, (subtotalPkr / freeShippingThresholdPkr) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#F4F9FC] text-[#167BC0]">
                <ShoppingBag className="h-8 w-8" />
              </div>
              <h3 className="text-base font-semibold text-[#102B50]">
                Your cart is currently empty
              </h3>
              <p className="mt-1.5 max-w-xs text-sm text-[#64748B]">
                Explore BRINZAA washing powder pack sizes and add your selection
                to begin checkout.
              </p>
              <Link
                href="/shop"
                onClick={closeCart}
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#102B50] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#167BC0]"
              >
                Shop Now
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <ul className="space-y-4">
              {items.map((item) => (
                <li
                  key={item.variantId}
                  className="flex gap-4 rounded-2xl border border-slate-100 bg-white p-3.5 shadow-sm"
                >
                  <Link
                    href={`/products/${item.slug}`}
                    onClick={closeCart}
                    className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#F4F9FC]"
                  >
                    <img
                      src={item.imageUrl || "/images/brinzaa-packshot.jpg"}
                      alt={item.productName}
                      className="h-full w-full object-cover"
                    />
                  </Link>

                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/products/${item.slug}`}
                          onClick={closeCart}
                          className="block truncate text-sm font-bold text-[#102B50] hover:text-[#167BC0]"
                        >
                          {item.productName}
                        </Link>
                        <p className="mt-0.5 text-xs text-[#64748B]">
                          {item.variantLabel}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.variantId)}
                        aria-label={`Remove ${item.productName}`}
                        className="rounded-lg p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-full border border-slate-200 bg-[#F4F9FC]">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.variantId, item.quantity - 1)
                          }
                          aria-label="Decrease quantity"
                          className="flex h-7 w-7 items-center justify-center rounded-full text-[#172B49] transition hover:bg-white"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-bold text-[#102B50]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.variantId, item.quantity + 1)
                          }
                          aria-label="Increase quantity"
                          className="flex h-7 w-7 items-center justify-center rounded-full text-[#172B49] transition hover:bg-white"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <p className="text-sm font-bold text-[#102B50]">
                        {formatPkr(item.pricePkr * item.quantity)}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer totals */}
        {items.length > 0 && (
          <div className="border-t border-slate-100 bg-[#F4F9FC]/60 px-6 py-5 space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#64748B]">
                <span>Subtotal</span>
                <span className="font-medium text-[#172B49]">
                  {formatPkr(subtotalPkr)}
                </span>
              </div>
              <div className="flex justify-between text-[#64748B]">
                <span>Shipping</span>
                <span className="font-medium text-[#172B49]">
                  {shipping === 0 ? "Free" : formatPkr(shipping)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-bold text-[#102B50]">
                <span>Estimated Total</span>
                <span>{formatPkr(total)}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 pt-1">
              <Link
                href="/checkout"
                onClick={closeCart}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#102B50] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#167BC0]"
              >
                Proceed to Checkout
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/cart"
                onClick={closeCart}
                className="flex w-full items-center justify-center rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#172B49] transition hover:border-[#167BC0] hover:text-[#167BC0]"
              >
                View Full Cart
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
