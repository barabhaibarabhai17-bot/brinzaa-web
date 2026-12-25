"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  Globe,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageSquare,
  Package,
  Plus,
  ShoppingCart,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type {
  Category,
  FaqItem,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  Review,
  SiteSettings,
  UserProfile,
} from "@/types";
import {
  formatDate,
  formatPkr,
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
} from "@/lib/format";
import { THEME_PRESETS, type ThemePreset } from "@/lib/themes";

type Tab = "overview" | "products" | "orders" | "customers" | "website" | "reviews";

interface AdminStats {
  total_orders: number;
  total_sales_pkr: number;
  pending_orders: number;
  delivered_orders: number;
  product_count: number;
  total_stock_units: number;
  pending_reviews: number;
}

interface CustomerRow {
  name: string;
  phone: string;
  email: string;
  city: string;
  order_count: number;
  total_spent_pkr: number;
  last_order_at: string;
}

export function AdminDashboardClient() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);

  const [tab, setTab] = useState<Tab>("overview");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Add Product form state
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [pName, setPName] = useState("");
  const [pCategory, setPCategory] = useState("");
  const [pShort, setPShort] = useState("");
  const [pDesc, setPDesc] = useState("");
  const [pImageUrl, setPImageUrl] = useState("/images/brinzaa-packshot.jpg");
  const [pUploading, setPUploading] = useState(false);
  const [pSku, setPSku] = useState("");
  const [pLabel, setPLabel] = useState("1 kg Pack");
  const [pPrice, setPPrice] = useState("420");
  const [pStock, setPStock] = useState("50");

  // New FAQ state
  const [newFaqQ, setNewFaqQ] = useState("");
  const [newFaqA, setNewFaqA] = useState("");

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const loadAll = useCallback(async () => {
    const [ovRes, prodRes, ordRes, revRes, setRes, faqRes] = await Promise.all([
      fetch("/api/admin/overview"),
      fetch("/api/products?includeInactive=true"),
      fetch("/api/orders"),
      fetch("/api/reviews?all=true"),
      fetch("/api/settings"),
      fetch("/api/faqs?all=true"),
    ]);

    if (ovRes.ok) {
      const d = await ovRes.json();
      setStats(d.stats);
      setCustomers(d.customers || []);
    }
    if (prodRes.ok) {
      const d = await prodRes.json();
      setProducts(d.products || []);
      setCategories(d.categories || []);
      if (!pCategory && d.categories?.[0]?.id) {
        setPCategory(d.categories[0].id);
      }
    }
    if (ordRes.ok) {
      const d = await ordRes.json();
      setOrders(d.orders || []);
    }
    if (revRes.ok) {
      const d = await revRes.json();
      setReviews(d.reviews || []);
    }
    if (setRes.ok) {
      const d = await setRes.json();
      setSettings(d.settings);
    }
    if (faqRes.ok) {
      const d = await faqRes.json();
      setFaqs(d.faqs || []);
    }
  }, [pCategory]);

  const checkAuth = useCallback(async () => {
    setCheckingAuth(true);
    try {
      const res = await fetch("/api/auth/me");
      const data = await res.json();
      if (data.user?.role === "admin") {
        setUser(data.user);
        await loadAll();
      } else {
        setUser(null);
      }
    } finally {
      setCheckingAuth(false);
    }
  }, [loadAll]);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: loginEmail, password: loginPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setLoginError(data.error || "Invalid credentials.");
      return;
    }
    if (data.user?.role !== "admin") {
      setLoginError("This account does not have administrator privileges.");
      return;
    }
    await checkAuth();
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: pName,
        category_id: pCategory || categories[0]?.id,
        short_description: pShort,
        description: pDesc || pShort,
        verified_features: ["Manufactured by BRINZAA"],
        is_featured: true,
        is_active: true,
        image_url: pImageUrl,
        image_alt: pName,
        variants: [
          {
            sku: pSku || `BRZ-${Date.now().toString().slice(-5)}`,
            label: pLabel,
            weight_grams: 1000,
            price_pkr: Number(pPrice),
            stock_quantity: Number(pStock),
            is_active: true,
          },
        ],
      }),
    });
    if (res.ok) {
      setShowAddProduct(false);
      setPName("");
      setPShort("");
      setPDesc("");
      setPSku("");
      flashNotice("Product created successfully.");
      await loadAll();
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!confirm("Delete this product permanently?")) return;
    await fetch(`/api/products/${id}`, { method: "DELETE" });
    flashNotice("Product deleted.");
    await loadAll();
  };

  const handleUpdateOrder = async (
    id: string,
    patch: { order_status?: OrderStatus; payment_status?: PaymentStatus; tracking_note?: string }
  ) => {
    const res = await fetch(`/api/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      flashNotice("Order updated.");
      await loadAll();
    }
  };

  const handleReviewStatus = async (
    id: string,
    status: "approved" | "rejected"
  ) => {
    await fetch(`/api/reviews/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    flashNotice(`Review ${status}.`);
    await loadAll();
  };

  const handleDeleteReview = async (id: string) => {
    await fetch(`/api/reviews/${id}`, { method: "DELETE" });
    flashNotice("Review deleted.");
    await loadAll();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    if (res.ok) {
      document.documentElement.setAttribute(
        "data-theme",
        settings.theme_preset || "signature-blue"
      );
      flashNotice("Website settings & theme saved!");
      await loadAll();
    }
  };

  const handleAddFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/faqs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: newFaqQ,
        answer: newFaqA,
        sort_order: faqs.length + 1,
        is_active: true,
      }),
    });
    if (res.ok) {
      setNewFaqQ("");
      setNewFaqA("");
      flashNotice("FAQ added.");
      await loadAll();
    }
  };

  const handleDeleteFaq = async (id: string) => {
    await fetch(`/api/faqs?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    flashNotice("FAQ removed.");
    await loadAll();
  };

  if (checkingAuth) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-24 text-center text-sm text-[#64748B]">
        Verifying administrator access...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20">
        <div className="rounded-[2rem] border border-slate-100 bg-white p-8 shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#102B50] text-white">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-center text-2xl font-extrabold text-[#102B50]">
            Admin Sign In
          </h1>
          <p className="mt-1.5 text-center text-xs text-[#64748B]">
            Role-protected portal. Configure{" "}
            <code className="rounded bg-[#F4F9FC] px-1">ADMIN_EMAIL</code> &amp;{" "}
            <code className="rounded bg-[#F4F9FC] px-1">ADMIN_PASSWORD</code> in
            your environment (or use Supabase Auth with{" "}
            <code className="rounded bg-[#F4F9FC] px-1">role = &apos;admin&apos;</code>).
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-3.5">
            <input
              type="email"
              required
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="Admin Email"
              className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0]"
            />
            <input
              type="password"
              required
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="Password"
              className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0]"
            />
            {loginError && (
              <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                {loginError}
              </p>
            )}
            <button
              type="submit"
              className="w-full rounded-full bg-[#102B50] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#167BC0]"
            >
              Sign In to Admin Portal
            </button>
          </form>
        </div>
      </div>
    );
  }

  const TABS: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "products", label: "Products", icon: Package },
    { id: "orders", label: "Orders", icon: ShoppingCart },
    { id: "customers", label: "Customers", icon: Users },
    { id: "website", label: "Website & FAQs", icon: Globe },
    { id: "reviews", label: "Reviews", icon: MessageSquare },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#167BC0]">
            BRINZAA Operations
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-[#102B50]">
            Admin Dashboard
          </h1>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-5 py-2.5 text-xs font-bold text-[#172B49] hover:border-rose-300 hover:text-rose-700"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>

      {notice && (
        <div className="mt-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          {notice}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold transition ${
                active
                  ? "bg-[#102B50] text-white"
                  : "bg-[#F4F9FC] text-[#172B49] hover:text-[#167BC0]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
              {t.id === "reviews" && (stats?.pending_reviews ?? 0) > 0 && (
                <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] text-[#102B50]">
                  {stats?.pending_reviews}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="mt-8">
        {/* OVERVIEW */}
        {tab === "overview" && stats && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { label: "Total Orders", value: String(stats.total_orders) },
              { label: "Total Sales", value: formatPkr(stats.total_sales_pkr) },
              { label: "Pending Orders", value: String(stats.pending_orders) },
              { label: "Delivered Orders", value: String(stats.delivered_orders) },
              { label: "Active Products", value: String(stats.product_count) },
              { label: "Total Stock Units", value: String(stats.total_stock_units) },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-3xl border border-slate-100 bg-[#F4F9FC] p-6"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  {kpi.label}
                </p>
                <p className="mt-2 text-3xl font-extrabold text-[#102B50]">
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* PRODUCTS */}
        {tab === "products" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-[#102B50]">
                Product Catalog ({products.length})
              </h2>
              <button
                type="button"
                onClick={() => setShowAddProduct((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#167BC0] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#102B50]"
              >
                <Plus className="h-4 w-4" />
                Add Product
              </button>
            </div>

            {showAddProduct && (
              <form
                onSubmit={handleCreateProduct}
                className="grid grid-cols-1 gap-4 rounded-3xl border border-slate-200 bg-[#F4F9FC] p-6 sm:grid-cols-2"
              >
                <input
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="Product Name *"
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                />
                <select
                  value={pCategory}
                  onChange={(e) => setPCategory(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.is_active ? "" : "(Future/Hidden)"}
                    </option>
                  ))}
                </select>
                <div className="sm:col-span-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    value={pImageUrl}
                    onChange={(e) => setPImageUrl(e.target.value)}
                    placeholder="Image URL"
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                  />
                  <label className="cursor-pointer rounded-xl border border-[#167BC0] bg-white px-4 py-2.5 text-center text-xs font-bold text-[#167BC0] transition hover:bg-[#167BC0] hover:text-white">
                    {pUploading ? "Uploading..." : "Upload Image"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      className="hidden"
                      disabled={pUploading}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setPUploading(true);
                        try {
                          const fd = new FormData();
                          fd.append("file", file);
                          const res = await fetch("/api/admin/upload", {
                            method: "POST",
                            body: fd,
                          });
                          const data = await res.json();
                          if (res.ok && data.url) {
                            setPImageUrl(data.url);
                            flashNotice(`Image uploaded (${data.storage}).`);
                          } else {
                            flashNotice(data.error || "Upload failed.");
                          }
                        } finally {
                          setPUploading(false);
                        }
                      }}
                    />
                  </label>
                </div>
                <input
                  required
                  value={pShort}
                  onChange={(e) => setPShort(e.target.value)}
                  placeholder="Short Description *"
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none sm:col-span-2"
                />
                <textarea
                  rows={2}
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  placeholder="Full Description"
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none sm:col-span-2"
                />
                <input
                  required
                  value={pSku}
                  onChange={(e) => setPSku(e.target.value)}
                  placeholder="SKU (e.g. BRZ-WP-3KG)"
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                />
                <input
                  required
                  value={pLabel}
                  onChange={(e) => setPLabel(e.target.value)}
                  placeholder="Pack Size Label (e.g. 3 kg Pack)"
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                />
                <input
                  required
                  type="number"
                  value={pPrice}
                  onChange={(e) => setPPrice(e.target.value)}
                  placeholder="Price in PKR"
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                />
                <input
                  required
                  type="number"
                  value={pStock}
                  onChange={(e) => setPStock(e.target.value)}
                  placeholder="Stock Quantity"
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                />
                <div className="sm:col-span-2 flex gap-2">
                  <button
                    type="submit"
                    className="rounded-full bg-[#102B50] px-6 py-2.5 text-xs font-bold text-white"
                  >
                    Save Product
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddProduct(false)}
                    className="rounded-full border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-[#172B49]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="overflow-x-auto rounded-3xl border border-slate-100 bg-white shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F4F9FC] text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="px-5 py-4">Product</th>
                    <th className="px-5 py-4">Category</th>
                    <th className="px-5 py-4">Variants / Stock</th>
                    <th className="px-5 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td className="px-5 py-4 font-bold text-[#102B50]">
                        {p.name}
                      </td>
                      <td className="px-5 py-4 text-[#64748B]">
                        {p.category_name}
                      </td>
                      <td className="px-5 py-4 text-xs text-[#172B49]">
                        {p.variants.map((v) => (
                          <div key={v.id}>
                            {v.label}: {formatPkr(v.price_pkr)} ({v.stock_quantity} in stock)
                          </div>
                        ))}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p.id)}
                          className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          aria-label="Delete product"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ORDERS */}
        {tab === "orders" && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-200 bg-[#F4F9FC]/60 p-12 text-center text-sm text-[#64748B]">
                No orders received yet.
              </div>
            ) : (
              orders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-lg font-extrabold text-[#102B50]">
                        {order.order_number}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {formatDate(order.created_at)} •{" "}
                        {order.payment_method.toUpperCase()} •{" "}
                        {formatPkr(order.total_pkr)}
                      </p>
                      <p className="mt-2 text-sm text-[#172B49]">
                        <strong>{order.customer_name}</strong> ({order.customer_phone}) —{" "}
                        {order.address_line}, {order.city}, {order.province}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <select
                        value={order.order_status}
                        onChange={(e) =>
                          handleUpdateOrder(order.id, {
                            order_status: e.target.value as OrderStatus,
                          })
                        }
                        className={`rounded-full border px-3 py-1.5 text-xs font-bold outline-none ${
                          ORDER_STATUS_META[order.order_status]?.className || ""
                        }`}
                      >
                        {Object.entries(ORDER_STATUS_META).map(([k, v]) => (
                          <option key={k} value={k}>
                            Order: {v.label}
                          </option>
                        ))}
                      </select>

                      <select
                        value={order.payment_status}
                        onChange={(e) =>
                          handleUpdateOrder(order.id, {
                            payment_status: e.target.value as PaymentStatus,
                          })
                        }
                        className={`rounded-full border px-3 py-1.5 text-xs font-bold outline-none ${
                          PAYMENT_STATUS_META[order.payment_status]?.className ||
                          ""
                        }`}
                      >
                        {Object.entries(PAYMENT_STATUS_META).map(([k, v]) => (
                          <option key={k} value={k}>
                            Payment: {v.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* CUSTOMERS */}
        {tab === "customers" && (
          <div className="overflow-x-auto rounded-3xl border border-slate-100 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F4F9FC] text-xs font-bold uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="px-5 py-4">Name</th>
                  <th className="px-5 py-4">Phone</th>
                  <th className="px-5 py-4">City</th>
                  <th className="px-5 py-4">Orders</th>
                  <th className="px-5 py-4">Total Spent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-[#64748B]">
                      No customers yet.
                    </td>
                  </tr>
                ) : (
                  customers.map((c, idx) => (
                    <tr key={idx}>
                      <td className="px-5 py-4 font-bold text-[#102B50]">{c.name}</td>
                      <td className="px-5 py-4 text-[#64748B]">{c.phone}</td>
                      <td className="px-5 py-4 text-[#64748B]">{c.city}</td>
                      <td className="px-5 py-4 font-semibold">{c.order_count}</td>
                      <td className="px-5 py-4 font-bold text-[#102B50]">
                        {formatPkr(c.total_spent_pkr)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* WEBSITE & FAQS */}
        {tab === "website" && settings && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <form
              onSubmit={handleSaveSettings}
              className="space-y-4 rounded-3xl border border-slate-100 bg-[#F4F9FC] p-6"
            >
              <h2 className="text-lg font-bold text-[#102B50]">
                Storefront Settings &amp; Theme
              </h2>

              {/* Theme Preset Picker */}
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Website Color Theme
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {(Object.keys(THEME_PRESETS) as ThemePreset[]).map((key) => {
                    const preset = THEME_PRESETS[key];
                    const active =
                      (settings.theme_preset || "signature-blue") === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setSettings({ ...settings, theme_preset: key });
                          document.documentElement.setAttribute(
                            "data-theme",
                            key
                          );
                        }}
                        className={`flex items-center gap-3 rounded-2xl border bg-white p-3 text-left transition ${
                          active
                            ? "border-[#167BC0] ring-2 ring-[#28A9E8]/30"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <div className="flex shrink-0 -space-x-1">
                          <span
                            className="h-5 w-5 rounded-full border border-white"
                            style={{ backgroundColor: preset.navy }}
                          />
                          <span
                            className="h-5 w-5 rounded-full border border-white"
                            style={{ backgroundColor: preset.brand }}
                          />
                          <span
                            className="h-5 w-5 rounded-full border border-white"
                            style={{ backgroundColor: preset.accent }}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#102B50]">
                            {preset.name}
                          </p>
                          <p className="truncate text-[10px] text-[#64748B]">
                            {active ? "Selected" : "Click to preview"}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-[#172B49]">
                <input
                  type="checkbox"
                  checked={settings.announcement_enabled}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      announcement_enabled: e.target.checked,
                    })
                  }
                />
                Show Announcement Bar
              </label>
              <input
                value={settings.announcement_text}
                onChange={(e) =>
                  setSettings({ ...settings, announcement_text: e.target.value })
                }
                placeholder="Announcement bar text"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
              />
              <input
                value={settings.hero_headline}
                onChange={(e) =>
                  setSettings({ ...settings, hero_headline: e.target.value })
                }
                placeholder="Hero Headline"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
              />
              <textarea
                rows={2}
                value={settings.hero_subtext}
                onChange={(e) =>
                  setSettings({ ...settings, hero_subtext: e.target.value })
                }
                placeholder="Hero Supporting Text"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
              />
              <input
                value={settings.about_headline}
                onChange={(e) =>
                  setSettings({ ...settings, about_headline: e.target.value })
                }
                placeholder="About Us Headline"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
              />
              <textarea
                rows={3}
                value={settings.about_body}
                onChange={(e) =>
                  setSettings({ ...settings, about_body: e.target.value })
                }
                placeholder="About Us Content"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={settings.contact_email}
                  onChange={(e) =>
                    setSettings({ ...settings, contact_email: e.target.value })
                  }
                  placeholder="Support Email"
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                />
                <input
                  value={settings.contact_phone}
                  onChange={(e) =>
                    setSettings({ ...settings, contact_phone: e.target.value })
                  }
                  placeholder="Support Phone"
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                />
              </div>
              <input
                value={settings.contact_address}
                onChange={(e) =>
                  setSettings({ ...settings, contact_address: e.target.value })
                }
                placeholder="Business Address"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  value={settings.whatsapp_number}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      whatsapp_number: e.target.value,
                    })
                  }
                  placeholder="WhatsApp (e.g. 923001234567)"
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                />
                <input
                  value={settings.instagram_url}
                  onChange={(e) =>
                    setSettings({ ...settings, instagram_url: e.target.value })
                  }
                  placeholder="Instagram URL"
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                />
                <input
                  value={settings.facebook_url}
                  onChange={(e) =>
                    setSettings({ ...settings, facebook_url: e.target.value })
                  }
                  placeholder="Facebook URL"
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-[#64748B]">
                    Shipping Fee (PKR)
                  </label>
                  <input
                    type="number"
                    value={settings.shipping_fee_pkr}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        shipping_fee_pkr: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#64748B]">
                    Free Shipping Threshold (PKR)
                  </label>
                  <input
                    type="number"
                    value={settings.free_shipping_threshold_pkr}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        free_shipping_threshold_pkr: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="rounded-full bg-[#102B50] px-6 py-3 text-xs font-bold text-white hover:bg-[#167BC0]"
              >
                Save Website Settings
              </button>
            </form>

            {/* FAQs Manager */}
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#102B50]">Manage FAQs</h2>
              <form
                onSubmit={handleAddFaq}
                className="space-y-3 rounded-3xl border border-slate-200 bg-[#F4F9FC] p-5"
              >
                <input
                  required
                  value={newFaqQ}
                  onChange={(e) => setNewFaqQ(e.target.value)}
                  placeholder="Question *"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                />
                <textarea
                  required
                  rows={2}
                  value={newFaqA}
                  onChange={(e) => setNewFaqA(e.target.value)}
                  placeholder="Answer *"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                />
                <button
                  type="submit"
                  className="rounded-full bg-[#167BC0] px-5 py-2 text-xs font-bold text-white"
                >
                  Add FAQ
                </button>
              </form>

              <div className="space-y-2.5">
                {faqs.map((faq) => (
                  <div
                    key={faq.id}
                    className="flex items-start justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-4 text-sm shadow-sm"
                  >
                    <div>
                      <p className="font-bold text-[#102B50]">{faq.question}</p>
                      <p className="mt-1 text-xs text-[#64748B]">{faq.answer}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteFaq(faq.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* REVIEWS MODERATION */}
        {tab === "reviews" && (
          <div className="space-y-4">
            {reviews.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-200 bg-[#F4F9FC]/60 p-12 text-center text-sm text-[#64748B]">
                No customer reviews submitted yet.
              </div>
            ) : (
              reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="flex flex-wrap items-start justify-between gap-4 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#102B50]">
                        {rev.author_name}
                      </span>
                      <span className="rounded-full bg-[#F4F9FC] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#167BC0]">
                        {rev.status}
                      </span>
                      <span className="text-xs text-[#64748B]">
                        {rev.rating}/5 ★
                      </span>
                    </div>
                    {rev.title && (
                      <p className="mt-1 text-sm font-semibold text-[#172B49]">
                        {rev.title}
                      </p>
                    )}
                    <p className="mt-1 text-sm text-[#64748B]">{rev.comment}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleReviewStatus(rev.id, "approved")}
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReviewStatus(rev.id, "rejected")}
                      className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteReview(rev.id)}
                      className="rounded-full p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
