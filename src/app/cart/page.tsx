"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useCart } from "@/components/CartContext";
import { formatPkr } from "@/lib/format";

export default function CartPage() {
  const { items, subtotalPkr, updateQuantity, removeItem, isHydrated } =
    useCart();

  if (!isHydrated) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-20 text-center text-sm text-[#64748B]">
        Loading your shopping cart...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <h1 className="text-3xl font-extrabold tracking-tight text-[#102B50] sm:text-4xl">
        Shopping Cart
      </h1>

      {items.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-slate-200 bg-[#F4F9FC]/60 px-6 py-20 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white text-[#167BC0] shadow-sm">
            <ShoppingBag className="h-8 w-8" />
          </div>
          <h2 className="mt-5 text-xl font-bold text-[#102B50]">
            Your cart is empty
          </h2>
          <p className="mt-2 text-sm text-[#64748B]">
            Add BRINZAA washing powder pack sizes to your cart to continue to
            checkout.
          </p>
          <Link
            href="/shop"
            className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#102B50] px-7 py-3.5 text-sm font-bold text-white transition hover:bg-[#167BC0]"
          >
            Continue Shopping
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            {items.map((item) => (
              <div
                key={item.variantId}
                className="flex flex-col gap-4 rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
              >
                <Link
                  href={`/products/${item.slug}`}
                  className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-[#F4F9FC]"
                >
                  <img
                    src={item.imageUrl || "/images/brinzaa-packshot.jpg"}
                    alt={item.productName}
                    className="h-full w-full object-cover"
                  />
                </Link>

                <div className="flex-1 min-w-0">
                  <Link
                    href={`/products/${item.slug}`}
                    className="text-lg font-bold text-[#102B50] hover:text-[#167BC0]"
                  >
                    {item.productName}
                  </Link>
                  <p className="text-sm text-[#64748B]">
                    {item.variantLabel} • SKU: {item.sku}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#167BC0]">
                    {formatPkr(item.pricePkr)} each
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                  <div className="inline-flex items-center rounded-full border border-slate-200 bg-[#F4F9FC]">
                    <button
                      type="button"
                      onClick={() =>
                        updateQuantity(item.variantId, item.quantity - 1)
                      }
                      aria-label="Decrease quantity"
                      className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-9 text-center text-sm font-bold text-[#102B50]">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateQuantity(item.variantId, item.quantity + 1)
                      }
                      aria-label="Increase quantity"
                      className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-base font-extrabold text-[#102B50]">
                      {formatPkr(item.pricePkr * item.quantity)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeItem(item.variantId)}
                      aria-label="Remove item"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4">
            <div className="rounded-3xl border border-slate-100 bg-[#F4F9FC] p-6">
              <h2 className="text-lg font-extrabold text-[#102B50]">
                Order Summary
              </h2>
              <div className="mt-5 space-y-3 text-sm">
                <div className="flex justify-between text-[#64748B]">
                  <span>Subtotal</span>
                  <span className="font-semibold text-[#172B49]">
                    {formatPkr(subtotalPkr)}
                  </span>
                </div>
                <div className="flex justify-between text-[#64748B]">
                  <span>Shipping</span>
                  <span className="text-[#172B49]">Calculated at checkout</span>
                </div>
                <div className="border-t border-slate-200 pt-3 flex justify-between text-lg font-extrabold text-[#102B50]">
                  <span>Subtotal</span>
                  <span>{formatPkr(subtotalPkr)}</span>
                </div>
              </div>

              <Link
                href="/checkout"
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-[#102B50] px-6 py-4 text-sm font-bold text-white transition hover:bg-[#167BC0]"
              >
                Proceed to Checkout
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/shop"
                className="mt-3 block text-center text-sm font-semibold text-[#167BC0] hover:underline"
              >
                Continue Shopping
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
