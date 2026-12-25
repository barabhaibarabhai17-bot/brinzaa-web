"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { LogOut, MapPin, Package, Plus, Trash2, User } from "lucide-react";
import type { Order, SavedAddress, UserProfile } from "@/types";
import {
  formatDate,
  formatPkr,
  ORDER_STATUS_META,
  PAKISTAN_PROVINCES,
} from "@/lib/format";

export default function AccountPage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [authError, setAuthError] = useState<string | null>(null);

  // Auth form fields
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  // Authenticated data
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrName, setAddrName] = useState("");
  const [addrPhone, setAddrPhone] = useState("");
  const [addrProvince, setAddrProvince] = useState<string>(PAKISTAN_PROVINCES[0]);
  const [addrCity, setAddrCity] = useState("");
  const [addrLine, setAddrLine] = useState("");

  const loadAccountData = useCallback(async () => {
    setLoading(true);
    try {
      const meRes = await fetch("/api/auth/me");
      const meData = await meRes.json();
      setUser(meData.user || null);
      if (meData.user) {
        const [ordRes, addrRes] = await Promise.all([
          fetch("/api/orders"),
          fetch("/api/account/addresses"),
        ]);
        if (ordRes.ok) {
          const od = await ordRes.json();
          setOrders(od.orders || []);
        }
        if (addrRes.ok) {
          const ad = await addrRes.json();
          setAddresses(ad.addresses || []);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccountData();
  }, [loadAccountData]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const endpoint =
      mode === "login" ? "/api/auth/login" : "/api/auth/register";
    const payload =
      mode === "login"
        ? { email, password }
        : { full_name: fullName, email, phone, password };

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthError(data.error || "Authentication failed.");
      return;
    }
    await loadAccountData();
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setOrders([]);
    setAddresses([]);
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/account/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: addrLabel,
        full_name: addrName,
        phone: addrPhone,
        province: addrProvince,
        city: addrCity,
        address_line: addrLine,
      }),
    });
    if (res.ok) {
      setShowAddrForm(false);
      setAddrName("");
      setAddrPhone("");
      setAddrCity("");
      setAddrLine("");
      await loadAccountData();
    }
  };

  const handleDeleteAddress = async (id: string) => {
    await fetch(`/api/account/addresses?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await loadAccountData();
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-24 text-center text-sm text-[#64748B]">
        Loading account...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:py-20">
        <div className="rounded-[2rem] border border-slate-100 bg-white p-8 shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F4F9FC] text-[#167BC0]">
            <User className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-center text-2xl font-extrabold text-[#102B50]">
            {mode === "login" ? "Customer Sign In" : "Create Account"}
          </h1>
          <p className="mt-1.5 text-center text-xs text-[#64748B]">
            Optional account to view order history and save delivery addresses.
          </p>

          <form onSubmit={handleAuth} className="mt-6 space-y-3.5">
            {mode === "register" && (
              <>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name *"
                  className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0] focus:bg-white"
                />
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Mobile Number (optional)"
                  className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0] focus:bg-white"
                />
              </>
            )}
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address *"
              className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0] focus:bg-white"
            />
            <input
              type="password"
              required
              minLength={mode === "register" ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password *"
              className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0] focus:bg-white"
            />

            {authError && (
              <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-full bg-[#102B50] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#167BC0]"
            >
              {mode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>

          <button
            type="button"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setAuthError(null);
            }}
            className="mt-5 w-full text-center text-xs font-semibold text-[#167BC0] hover:underline"
          >
            {mode === "login"
              ? "Need an account? Register here"
              : "Already have an account? Sign in"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#167BC0]">
            My Account
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-[#102B50]">
            Welcome, {user.full_name || user.email}
          </h1>
          <p className="text-sm text-[#64748B]">{user.email}</p>
        </div>
        <div className="flex items-center gap-3">
          {user.role === "admin" && (
            <Link
              href="/admin"
              className="rounded-full bg-[#167BC0] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#102B50]"
            >
              Open Admin Dashboard
            </Link>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-5 py-2.5 text-xs font-bold text-[#172B49] hover:border-rose-300 hover:text-rose-700"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Order History */}
        <div className="lg:col-span-7">
          <div className="flex items-center gap-2">
            <Package className="h-5 w-5 text-[#167BC0]" />
            <h2 className="text-xl font-bold text-[#102B50]">Order History</h2>
          </div>

          {orders.length === 0 ? (
            <div className="mt-4 rounded-3xl border border-dashed border-slate-200 bg-[#F4F9FC]/60 p-8 text-sm text-[#64748B]">
              No orders linked to this account yet.{" "}
              <Link href="/shop" className="font-bold text-[#167BC0] underline">
                Browse products
              </Link>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-base font-extrabold text-[#102B50]">
                      {order.order_number}
                    </span>
                    <span
                      className={`rounded-full border px-3 py-1 text-[11px] font-bold ${
                        ORDER_STATUS_META[order.order_status]?.className ||
                        "bg-slate-100"
                      }`}
                    >
                      {ORDER_STATUS_META[order.order_status]?.label ||
                        order.order_status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#64748B]">
                    {formatDate(order.created_at)} • {order.city},{" "}
                    {order.province}
                  </p>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
                    <span className="text-[#64748B]">
                      {order.items.reduce((s, i) => s + i.quantity, 0)} item(s)
                    </span>
                    <span className="font-extrabold text-[#102B50]">
                      {formatPkr(order.total_pkr)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Saved Addresses */}
        <div className="lg:col-span-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-[#167BC0]" />
              <h2 className="text-xl font-bold text-[#102B50]">
                Saved Addresses
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowAddrForm((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full bg-[#F4F9FC] px-3.5 py-1.5 text-xs font-bold text-[#167BC0] hover:bg-[#102B50] hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>

          {showAddrForm && (
            <form
              onSubmit={handleAddAddress}
              className="mt-4 space-y-3 rounded-3xl border border-slate-200 bg-[#F4F9FC] p-5"
            >
              <input
                required
                value={addrLabel}
                onChange={(e) => setAddrLabel(e.target.value)}
                placeholder="Label (Home, Office)"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none"
              />
              <input
                required
                value={addrName}
                onChange={(e) => setAddrName(e.target.value)}
                placeholder="Recipient Full Name *"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none"
              />
              <input
                required
                value={addrPhone}
                onChange={(e) => setAddrPhone(e.target.value)}
                placeholder="Mobile Number *"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none"
              />
              <select
                value={addrProvince}
                onChange={(e) => setAddrProvince(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none"
              >
                {PAKISTAN_PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <input
                required
                value={addrCity}
                onChange={(e) => setAddrCity(e.target.value)}
                placeholder="City *"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none"
              />
              <textarea
                required
                rows={2}
                value={addrLine}
                onChange={(e) => setAddrLine(e.target.value)}
                placeholder="Street Address *"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none"
              />
              <button
                type="submit"
                className="w-full rounded-full bg-[#102B50] px-4 py-2.5 text-xs font-bold text-white"
              >
                Save Address
              </button>
            </form>
          )}

          <div className="mt-4 space-y-3">
            {addresses.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-xs text-[#64748B]">
                No saved addresses yet.
              </p>
            ) : (
              addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="flex items-start justify-between rounded-2xl border border-slate-100 bg-[#F4F9FC]/60 p-4 text-sm"
                >
                  <div>
                    <p className="font-bold text-[#102B50]">
                      {addr.label} — {addr.full_name}
                    </p>
                    <p className="text-xs text-[#64748B]">{addr.phone}</p>
                    <p className="mt-1 text-xs text-[#172B49]">
                      {addr.address_line}, {addr.city}, {addr.province}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAddress(addr.id)}
                    aria-label="Delete address"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
