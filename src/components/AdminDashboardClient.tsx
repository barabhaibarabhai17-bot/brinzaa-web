"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Database,
  Download,
  Globe,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  ShoppingCart,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type {
  Category,
  ContactMessage,
  FaqItem,
  NewsletterSubscriber,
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
  normalizePakistanPhone,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
} from "@/lib/format";
import { THEME_PRESETS, type ThemePreset } from "@/lib/themes";
import { mapFirebaseAuthError, useFirebase } from "./FirebaseProvider";
import {
  checkIsDatabaseSeededFS,
  deleteContactFS,
  deleteFaqFS,
  deleteProductFS,
  deleteReviewFS,
  getCategoriesFS,
  getFaqsFS,
  getProductsFS,
  getPublicSettingsFS,
  listAllReviewsFS,
  listInboxFS,
  listOrdersFS,
  saveFaqFS,
  saveProductFS,
  saveSettingsFS,
  seedDatabaseFS,
  updateOrderFS,
  updateReviewStatusFS,
} from "@/lib/firestoreStore";
import { SEED_SETTINGS } from "@/lib/seed";

type Tab =
  | "overview"
  | "products"
  | "orders"
  | "customers"
  | "inbox"
  | "website"
  | "reviews";

interface EditableVariant {
  id?: string;
  sku: string;
  label: string;
  weight_grams: string;
  price_pkr: string;
  compare_at_price_pkr: string;
  stock_quantity: string;
  is_active: boolean;
}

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
  const {
    firebaseUser,
    authReady,
    isFirebaseAdmin,
    getAuthHeaders,
    syncServerSession,
    signInWithGoogle,
    signInWithEmail,
    sendPasswordReset,
    signOutFirebase,
  } = useFirebase();

  const [user, setUser] = useState<UserProfile | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [loginSubmitting, setLoginSubmitting] = useState(false);
  const [cloudSeeded, setCloudSeeded] = useState<boolean | null>(null);
  const [seedingCloud, setSeedingCloud] = useState(false);

  const [tab, setTab] = useState<Tab>("overview");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<"success" | "error">("success");
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<string | null>(null);
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});

  // Add Product form state
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [pName, setPName] = useState("");
  const [pCategory, setPCategory] = useState("");
  const [pShort, setPShort] = useState("");
  const [pDesc, setPDesc] = useState("");
  const [pImageUrl, setPImageUrl] = useState("/images/brinzaa-packshot.jpg");
  const [pUploading, setPUploading] = useState(false);
  const [pUploadError, setPUploadError] = useState<string | null>(null);
  const [pUploadSuccess, setPUploadSuccess] = useState<string | null>(null);
  const [pPreviewError, setPPreviewError] = useState(false);
  const [pSku, setPSku] = useState("");
  const [pLabel, setPLabel] = useState("1 kg Pack");
  const [pPrice, setPPrice] = useState("420");
  const [pStock, setPStock] = useState("50");

  // Edit Product form state
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [eName, setEName] = useState("");
  const [eCategory, setECategory] = useState("");
  const [eShort, setEShort] = useState("");
  const [eDesc, setEDesc] = useState("");
  const [eFeatures, setEFeatures] = useState("");
  const [eImageUrl, setEImageUrl] = useState("");
  const [eUploading, setEUploading] = useState(false);
  const [eUploadError, setEUploadError] = useState<string | null>(null);
  const [eUploadSuccess, setEUploadSuccess] = useState<string | null>(null);
  const [ePreviewError, setEPreviewError] = useState(false);
  const [eFeatured, setEFeatured] = useState(true);
  const [eActive, setEActive] = useState(true);
  const [eVariants, setEVariants] = useState<EditableVariant[]>([]);

  // New FAQ state
  const [newFaqQ, setNewFaqQ] = useState("");
  const [newFaqA, setNewFaqA] = useState("");

  const flashNotice = (msg: string, tone: "success" | "error" = "success") => {
    setNoticeTone(tone);
    setNotice(msg);
    setTimeout(() => setNotice(null), tone === "error" ? 6000 : 3000);
  };

  const uploadProductImage = async (
    file: File,
    target: "add" | "edit"
  ) => {
    const isAdd = target === "add";
    const setUploading = isAdd ? setPUploading : setEUploading;
    const setUrl = isAdd ? setPImageUrl : setEImageUrl;
    const setError = isAdd ? setPUploadError : setEUploadError;
    const setSuccess = isAdd ? setPUploadSuccess : setEUploadSuccess;
    const setPreviewErr = isAdd ? setPPreviewError : setEPreviewError;

    setError(null);
    setSuccess(null);

    if (file.size === 0) {
      const msg = "The selected image file is empty.";
      setError(msg);
      flashNotice(msg, "error");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      const msg = "Image must be smaller than 5 MB.";
      setError(msg);
      flashNotice(msg, "error");
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const uploadHeaders = await getAuthHeaders();
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        headers: uploadHeaders,
        body: fd,
      });

      const contentType = res.headers.get("content-type") || "";
      const data = contentType.includes("application/json")
        ? ((await res.json().catch(() => null)) as {
            url?: unknown;
            storage?: unknown;
            error?: unknown;
          } | null)
        : null;

      if (!res.ok) {
        const msg =
          (data && typeof data.error === "string" && data.error) ||
          `Image upload failed (HTTP ${res.status}).`;
        setError(msg);
        flashNotice(msg, "error");
        return;
      }

      const returnedUrl =
        data && typeof data.url === "string" ? data.url.trim() : "";
      if (
        !returnedUrl ||
        (!returnedUrl.startsWith("https://") &&
          !returnedUrl.startsWith("http://") &&
          !returnedUrl.startsWith("/"))
      ) {
        const msg = "Upload succeeded but no valid public image URL was returned.";
        setError(msg);
        flashNotice(msg, "error");
        return;
      }

      setPreviewErr(false);
      setUrl(returnedUrl);
      const storageLabel =
        data && typeof data.storage === "string"
          ? ` (${data.storage.toUpperCase()})`
          : "";
      const okMsg = `Image uploaded${storageLabel}. Click Save to apply this image to the product.`;
      setSuccess(okMsg);
      flashNotice(`Image uploaded${storageLabel}.`);
    } catch {
      const msg = "Network error while uploading image. Please try again.";
      setError(msg);
      flashNotice(msg, "error");
    } finally {
      setUploading(false);
    }
  };

  const recomputeOverview = useCallback(
    (ordList: Order[], prodList: Product[], revList: Review[]) => {
      const totalSales = ordList
        .filter((o) => o.order_status !== "cancelled")
        .reduce((sum, o) => sum + Number(o.total_pkr || 0), 0);
      const totalStock = prodList.reduce(
        (sum, p) =>
          sum +
          (p.variants || []).reduce(
            (vs, v) => vs + Number(v.stock_quantity || 0),
            0
          ),
        0
      );
      setStats({
        total_orders: ordList.length,
        total_sales_pkr: totalSales,
        pending_orders: ordList.filter((o) => o.order_status === "pending").length,
        delivered_orders: ordList.filter((o) => o.order_status === "delivered")
          .length,
        product_count: prodList.length,
        total_stock_units: totalStock,
        pending_reviews: revList.filter((r) => r.status === "pending").length,
      });

      const map = new Map<string, CustomerRow>();
      for (const o of ordList) {
        const key =
          normalizePakistanPhone(o.customer_phone) || o.customer_email || o.id;
        const ex = map.get(key);
        if (ex) {
          ex.order_count += 1;
          if (o.order_status !== "cancelled") ex.total_spent_pkr += o.total_pkr;
          if (o.created_at > ex.last_order_at) ex.last_order_at = o.created_at;
        } else {
          map.set(key, {
            name: o.customer_name,
            phone: o.customer_phone,
            email: o.customer_email || "",
            city: o.city,
            order_count: 1,
            total_spent_pkr: o.order_status === "cancelled" ? 0 : o.total_pkr,
            last_order_at: o.created_at,
          });
        }
      }
      setCustomers(
        Array.from(map.values()).sort((a, b) =>
          b.last_order_at.localeCompare(a.last_order_at)
        )
      );
    },
    []
  );

  const loadAll = useCallback(async () => {
    if (isFirebaseAdmin) {
      const seeded = await checkIsDatabaseSeededFS();
      setCloudSeeded(seeded);
      if (seeded) {
        const [
          fsSettings,
          fsCats,
          fsProds,
          fsOrders,
          fsReviews,
          fsFaqs,
          fsInbox,
        ] = await Promise.all([
          getPublicSettingsFS(),
          getCategoriesFS(),
          getProductsFS(),
          listOrdersFS(),
          listAllReviewsFS(),
          getFaqsFS(),
          listInboxFS(),
        ]);
        const nextSettings = fsSettings || SEED_SETTINGS;
        setSettings(nextSettings);
        setCategories(fsCats);
        if (!pCategory && fsCats[0]?.id) setPCategory(fsCats[0].id);
        setProducts(fsProds);
        setOrders(fsOrders);
        setTrackingDrafts((prev) => {
          const next = { ...prev };
          for (const o of fsOrders) {
            if (next[o.id] === undefined) next[o.id] = o.tracking_note || "";
          }
          return next;
        });
        setReviews(fsReviews);
        setFaqs(fsFaqs);
        setMessages(fsInbox.messages);
        setSubscribers(fsInbox.subscribers);
        recomputeOverview(fsOrders, fsProds, fsReviews);
        return;
      }
      setSettings(SEED_SETTINGS);
      recomputeOverview([], [], []);
      return;
    }

    const authHeaders = await getAuthHeaders();
    const [ovRes, prodRes, ordRes, revRes, setRes, faqRes, inboxRes] =
      await Promise.all([
        fetch("/api/admin/overview", { headers: authHeaders }),
        fetch("/api/products?includeInactive=true", { headers: authHeaders }),
        fetch("/api/orders", { headers: authHeaders }),
        fetch("/api/reviews?all=true", { headers: authHeaders }),
        fetch("/api/settings", { headers: authHeaders }),
        fetch("/api/faqs?all=true", { headers: authHeaders }),
        fetch("/api/admin/inbox", { headers: authHeaders }),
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
      const loadedOrders: Order[] = d.orders || [];
      setOrders(loadedOrders);
      setTrackingDrafts((prev) => {
        const next = { ...prev };
        for (const o of loadedOrders) {
          if (next[o.id] === undefined) next[o.id] = o.tracking_note || "";
        }
        return next;
      });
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
    if (inboxRes.ok) {
      const d = await inboxRes.json();
      setMessages(d.messages || []);
      setSubscribers(d.subscribers || []);
    }
  }, [isFirebaseAdmin, pCategory, recomputeOverview]);

  const checkAuth = useCallback(async () => {
    setCheckingAuth(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/auth/me", { headers });
      if (!res.ok) {
        setUser(null);
        return;
      }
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
  }, [getAuthHeaders, loadAll]);

  useEffect(() => {
    if (authReady) {
      void checkAuth();
    }
  }, [authReady, firebaseUser, isFirebaseAdmin, checkAuth]);

  const handleGoogleAdminLogin = async () => {
    setLoginError(null);
    setLoginNotice(null);
    setLoginSubmitting(true);
    try {
      const signedIn = await signInWithGoogle();
      if (!signedIn) return;
      const synced = await syncServerSession(signedIn);
      if (synced.user?.role !== "admin") {
        await signOutFirebase();
        setUser(null);
        setLoginError(
          `Signed in as ${signedIn.email || "this account"}. Only authorized administrator accounts have access.`
        );
        return;
      }
      await checkAuth();
    } catch (err) {
      setLoginError(mapFirebaseAuthError(err));
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleInitializeCloudDb = async () => {
    setSeedingCloud(true);
    try {
      await seedDatabaseFS(settings || SEED_SETTINGS);
      setCloudSeeded(true);
      flashNotice("Cloud database initialized with starter catalog & settings.");
      await loadAll();
    } catch (err) {
      flashNotice(
        err instanceof Error ? err.message : "Could not initialize database."
      );
    } finally {
      setSeedingCloud(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginNotice(null);
    setLoginSubmitting(true);
    try {
      const signedIn = await signInWithEmail(loginEmail, loginPassword);
      const synced = await syncServerSession(signedIn);
      if (synced.user?.role !== "admin") {
        await signOutFirebase();
        setUser(null);
        setLoginError("This account does not have administrator privileges.");
        return;
      }
      setLoginPassword("");
      await checkAuth();
    } catch (err) {
      setLoginError(mapFirebaseAuthError(err));
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleAdminPasswordReset = async () => {
    setLoginError(null);
    setLoginNotice(null);
    if (!loginEmail.trim()) {
      setLoginError("Enter your administrator email address above first.");
      return;
    }
    try {
      await sendPasswordReset(loginEmail);
      setLoginNotice("Password reset link sent. Please check your inbox.");
    } catch (err) {
      setLoginError(mapFirebaseAuthError(err));
    }
  };

  const handleLogout = async () => {
    await signOutFirebase();
    setUser(null);
    setOrders([]);
    setCustomers([]);
    setMessages([]);
    setSubscribers([]);
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pUploading) {
      flashNotice("Please wait for the image upload to finish.", "error");
      return;
    }
    const finalImageUrl = pImageUrl.trim() || "/images/brinzaa-packshot.jpg";
    const cat = categories.find((c) => c.id === (pCategory || categories[0]?.id));
    if (isFirebaseAdmin) {
      const newId = `prod-${Date.now()}`;
      const newProd: Product = {
        id: newId,
        category_id: cat?.id || "cat-washing-powder",
        category_name: cat?.name || "Washing Powder",
        category_slug: cat?.slug || "washing-powder",
        name: pName.trim(),
        slug: pName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        short_description: pShort.trim(),
        description: pDesc.trim() || pShort.trim(),
        verified_features: ["Manufactured by BRINZAA"],
        is_featured: true,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        images: [
          {
            id: `img-${Date.now()}`,
            product_id: newId,
            url: finalImageUrl,
            alt_text: pName.trim(),
            sort_order: 1,
          },
        ],
        variants: [
          {
            id: `var-${Date.now()}`,
            product_id: newId,
            sku: pSku || `BRZ-${Date.now().toString().slice(-5)}`,
            label: pLabel,
            weight_grams: 1000,
            price_pkr: Number(pPrice),
            compare_at_price_pkr: null,
            stock_quantity: Number(pStock),
            is_active: true,
          },
        ],
      };
      try {
        await saveProductFS(newProd);
        setShowAddProduct(false);
        setPName("");
        setPShort("");
        setPDesc("");
        setPSku("");
        setPImageUrl("/images/brinzaa-packshot.jpg");
        setPUploadError(null);
        setPUploadSuccess(null);
        setPPreviewError(false);
        flashNotice("Product saved to cloud database.");
        await loadAll();
      } catch (err) {
        flashNotice(
          err instanceof Error ? err.message : "Could not save product.",
          "error"
        );
      }
      return;
    }

    const headers = await getAuthHeaders({ "Content-Type": "application/json" });
    const res = await fetch("/api/products", {
      method: "POST",
      headers,
      body: JSON.stringify({
        name: pName,
        category_id: pCategory || categories[0]?.id,
        short_description: pShort,
        description: pDesc || pShort,
        verified_features: ["Manufactured by BRINZAA"],
        is_featured: true,
        is_active: true,
        image_url: finalImageUrl,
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
      setPImageUrl("/images/brinzaa-packshot.jpg");
      setPUploadError(null);
      setPUploadSuccess(null);
      setPPreviewError(false);
      flashNotice("Product created successfully.");
      await loadAll();
    } else {
      const data = await res.json().catch(() => ({}));
      flashNotice(data.error || "Could not create product.", "error");
    }
  };

  const startEditProduct = (product: Product) => {
    setShowAddProduct(false);
    setEditingProductId(product.id);
    setEName(product.name);
    setECategory(product.category_id);
    setEShort(product.short_description);
    setEDesc(product.description);
    setEFeatures((product.verified_features || []).join("\n"));
    setEImageUrl(product.images[0]?.url || "/images/brinzaa-packshot.jpg");
    setEUploadError(null);
    setEUploadSuccess(null);
    setEPreviewError(false);
    setEFeatured(product.is_featured);
    setEActive(product.is_active);
    setEVariants(
      product.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        label: v.label,
        weight_grams: String(v.weight_grams || 0),
        price_pkr: String(v.price_pkr),
        compare_at_price_pkr:
          v.compare_at_price_pkr !== null && v.compare_at_price_pkr !== undefined
            ? String(v.compare_at_price_pkr)
            : "",
        stock_quantity: String(v.stock_quantity),
        is_active: v.is_active,
      }))
    );
  };

  const handleSaveEditedProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProductId) return;
    if (eUploading) {
      flashNotice("Please wait for the image upload to finish.", "error");
      return;
    }
    const finalImageUrl = eImageUrl.trim();
    if (!finalImageUrl) {
      setEUploadError("Product image URL is required.");
      flashNotice("Product image URL is required.", "error");
      return;
    }
    if (isFirebaseAdmin) {
      const existing = products.find((p) => p.id === editingProductId);
      const cat = categories.find((c) => c.id === eCategory);
      try {
        await saveProductFS({
          id: editingProductId,
          category_id: eCategory,
          category_name: cat?.name || existing?.category_name || "Washing Powder",
          category_slug: cat?.slug || existing?.category_slug || "washing-powder",
          name: eName.trim(),
          slug: existing?.slug || eName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-"),
          short_description: eShort.trim(),
          description: eDesc.trim(),
          verified_features: eFeatures
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean),
          is_featured: eFeatured,
          is_active: eActive,
          created_at: existing?.created_at || new Date().toISOString(),
          updated_at: new Date().toISOString(),
          images: [
            {
              id: existing?.images[0]?.id || `img-${Date.now()}`,
              product_id: editingProductId,
              url: finalImageUrl,
              alt_text: eName.trim(),
              sort_order: 1,
            },
            ...(existing?.images.slice(1) || []),
          ],
          variants: eVariants.map((v, idx) => ({
            id: v.id || `var-${Date.now()}-${idx}`,
            product_id: editingProductId,
            sku: v.sku.trim(),
            label: v.label.trim(),
            weight_grams: Number(v.weight_grams) || 0,
            price_pkr: Number(v.price_pkr) || 0,
            compare_at_price_pkr: v.compare_at_price_pkr.trim()
              ? Number(v.compare_at_price_pkr)
              : null,
            stock_quantity: Number(v.stock_quantity) || 0,
            is_active: v.is_active,
          })),
        });
        setEditingProductId(null);
        setEUploadError(null);
        setEUploadSuccess(null);
        setEPreviewError(false);
        flashNotice("Product changes saved to cloud!");
        await loadAll();
      } catch (err) {
        flashNotice(
          err instanceof Error ? err.message : "Could not update product.",
          "error"
        );
      }
      return;
    }

    const headers = await getAuthHeaders({ "Content-Type": "application/json" });
    const res = await fetch(`/api/products/${editingProductId}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        name: eName.trim(),
        category_id: eCategory,
        short_description: eShort.trim(),
        description: eDesc.trim(),
        verified_features: eFeatures
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
        is_featured: eFeatured,
        is_active: eActive,
        image_url: finalImageUrl,
        image_alt: eName.trim(),
        variants: eVariants.map((v) => ({
          id: v.id,
          sku: v.sku.trim(),
          label: v.label.trim(),
          weight_grams: Number(v.weight_grams) || 0,
          price_pkr: Number(v.price_pkr) || 0,
          compare_at_price_pkr: v.compare_at_price_pkr.trim()
            ? Number(v.compare_at_price_pkr)
            : null,
          stock_quantity: Number(v.stock_quantity) || 0,
          is_active: v.is_active,
        })),
      }),
    });
    if (res.ok) {
      setEditingProductId(null);
      setEUploadError(null);
      setEUploadSuccess(null);
      setEPreviewError(false);
      flashNotice("Product changes saved!");
      await loadAll();
    } else {
      const data = await res.json().catch(() => ({}));
      flashNotice(data.error || "Could not update product.", "error");
    }
  };

  const handleDeleteProduct = async (id: string) => {
    setConfirmDeleteProductId(null);
    if (isFirebaseAdmin) {
      await deleteProductFS(id);
      flashNotice("Product deleted from cloud.");
      await loadAll();
      return;
    }
    const res = await fetch(`/api/products/${id}`, {
      method: "DELETE",
      headers: await getAuthHeaders(),
    });
    if (res.ok) {
      flashNotice("Product deleted.");
      await loadAll();
    }
  };

  const handleDeleteMessage = async (id: string) => {
    if (isFirebaseAdmin) {
      await deleteContactFS(id);
      flashNotice("Message removed.");
      await loadAll();
      return;
    }
    const res = await fetch(`/api/admin/inbox?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: await getAuthHeaders(),
    });
    if (res.ok) {
      flashNotice("Message removed.");
      await loadAll();
    }
  };

  const handleExportSubscribersCsv = () => {
    const rows = [
      ["Email", "Subscribed At"],
      ...subscribers.map((s) => [s.email, s.consented_at]),
    ];
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "brinzaa-subscribers.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleUpdateOrder = async (
    id: string,
    patch: { order_status?: OrderStatus; payment_status?: PaymentStatus; tracking_note?: string }
  ) => {
    if (isFirebaseAdmin) {
      const target = orders.find((o) => o.id === id);
      if (target) {
        await updateOrderFS(target, patch);
        flashNotice("Order updated in cloud.");
        await loadAll();
      }
      return;
    }
    const headers = await getAuthHeaders({ "Content-Type": "application/json" });
    const res = await fetch(`/api/orders/${id}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      flashNotice("Order updated.");
      await loadAll();
    } else {
      const data = await res.json().catch(() => ({}));
      flashNotice(data.error || "Could not update order.");
    }
  };

  const handleReviewStatus = async (
    id: string,
    status: "approved" | "rejected"
  ) => {
    if (isFirebaseAdmin) {
      await updateReviewStatusFS(id, status);
      flashNotice(`Review ${status}.`);
      await loadAll();
      return;
    }
    const headers = await getAuthHeaders({ "Content-Type": "application/json" });
    await fetch(`/api/reviews/${id}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ status }),
    });
    flashNotice(`Review ${status}.`);
    await loadAll();
  };

  const handleDeleteReview = async (id: string) => {
    if (isFirebaseAdmin) {
      await deleteReviewFS(id);
      flashNotice("Review deleted.");
      await loadAll();
      return;
    }
    await fetch(`/api/reviews/${id}`, {
      method: "DELETE",
      headers: await getAuthHeaders(),
    });
    flashNotice("Review deleted.");
    await loadAll();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    if (isFirebaseAdmin) {
      await saveSettingsFS(settings);
      document.documentElement.setAttribute(
        "data-theme",
        settings.theme_preset || "signature-blue"
      );
      flashNotice("Website settings, theme & payment accounts saved to cloud!");
      await loadAll();
      return;
    }
    const headers = await getAuthHeaders({ "Content-Type": "application/json" });
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers,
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
    if (isFirebaseAdmin) {
      await saveFaqFS({
        id: `faq-${Date.now()}`,
        question: newFaqQ.trim(),
        answer: newFaqA.trim(),
        sort_order: faqs.length + 1,
        is_active: true,
      });
      setNewFaqQ("");
      setNewFaqA("");
      flashNotice("FAQ saved to cloud.");
      await loadAll();
      return;
    }
    const headers = await getAuthHeaders({ "Content-Type": "application/json" });
    const res = await fetch("/api/faqs", {
      method: "POST",
      headers,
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
    if (isFirebaseAdmin) {
      await deleteFaqFS(id);
      flashNotice("FAQ removed.");
      await loadAll();
      return;
    }
    await fetch(`/api/faqs?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: await getAuthHeaders(),
    });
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
        <div className="rounded-[2rem] border border-slate-200/70 bg-white p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#102B50] text-white">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-center font-display text-2xl font-semibold text-[#102B50]">
            Admin Sign In
          </h1>
          <p className="mt-1.5 text-center text-xs text-[#64748B]">
            Sign in with your authorized Google account or administrator
            credentials to manage products, orders, payments, and storefront
            settings.
          </p>

          <button
            type="button"
            disabled={loginSubmitting}
            onClick={handleGoogleAdminLogin}
            className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-[#102B50] transition hover:border-[#167BC0] hover:bg-[#F4F9FC] disabled:opacity-60"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
              />
              <path
                fill="#34A853"
                d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09Z"
              />
              <path
                fill="#EA4335"
                d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
              />
            </svg>
            Sign In with Google
          </button>

          <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />
            <span>or</span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleLogin} className="space-y-3.5">
            <input
              type="email"
              required
              autoComplete="email"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="Admin Email"
              className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0]"
            />
            <input
              type="password"
              required
              autoComplete="current-password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="Password"
              className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0]"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleAdminPasswordReset}
                className="text-xs font-medium text-[#167BC0] hover:underline"
              >
                Forgot password?
              </button>
            </div>
            {loginNotice && (
              <p className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                {loginNotice}
              </p>
            )}
            {loginError && (
              <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                {loginError}
              </p>
            )}
            <button
              type="submit"
              disabled={loginSubmitting}
              className="w-full rounded-full bg-[#102B50] px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-[#167BC0] disabled:opacity-60"
            >
              {loginSubmitting ? "Verifying..." : "Sign In with Password"}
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
    { id: "inbox", label: "Inbox", icon: Inbox },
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
        <div
          role={noticeTone === "error" ? "alert" : "status"}
          className={`mt-4 flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold ${
            noticeTone === "error"
              ? "border border-rose-200 bg-rose-50 text-rose-800"
              : "bg-emerald-50 text-emerald-800"
          }`}
        >
          {noticeTone === "error" && (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{notice}</span>
        </div>
      )}

      {isFirebaseAdmin && cloudSeeded === false && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#167BC0]/30 bg-[#F4F9FC] p-5">
          <div className="flex items-start gap-3">
            <Database className="mt-0.5 h-5 w-5 shrink-0 text-[#167BC0]" />
            <div>
              <p className="text-sm font-bold text-[#102B50]">
                Cloud Database Ready to Initialize
              </p>
              <p className="text-xs text-[#64748B]">
                Populate your persistent database with the starter BRINZAA
                Washing Powder product, categories, FAQs, and store settings.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={seedingCloud}
            onClick={handleInitializeCloudDb}
            className="rounded-full bg-[#102B50] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#167BC0] disabled:opacity-60"
          >
            {seedingCloud ? "Initializing..." : "Initialize Cloud Database"}
          </button>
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
              {t.id === "inbox" && messages.length > 0 && (
                <span className="rounded-full bg-[#167BC0] px-1.5 py-0.5 text-[10px] text-white">
                  {messages.length}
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
                <div className="sm:col-span-2 rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-[#F4F9FC]">
                      {pImageUrl.trim() && !pPreviewError ? (
                        <img
                          key={pImageUrl.trim()}
                          src={pImageUrl.trim()}
                          alt={pName || "Product image preview"}
                          className="h-full w-full object-cover"
                          onError={() => setPPreviewError(true)}
                        />
                      ) : (
                        <ImageIcon className="h-6 w-6 text-slate-400" />
                      )}
                      {pUploading && (
                        <div className="absolute inset-0 flex items-center justify-center bg-white/80">
                          <Loader2 className="h-5 w-5 animate-spin text-[#167BC0]" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 space-y-2">
                      <label className="block text-[11px] font-bold text-[#64748B]">
                        Product Image URL (JPG, PNG, WebP, or AVIF, max 5 MB)
                      </label>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <input
                          value={pImageUrl}
                          onChange={(e) => {
                            setPImageUrl(e.target.value);
                            setPPreviewError(false);
                            setPUploadError(null);
                            setPUploadSuccess(null);
                          }}
                          placeholder="https://images.brinzaa.com/products/..."
                          className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                        />
                        <label
                          className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#167BC0] bg-white px-4 py-2.5 text-center text-xs font-bold text-[#167BC0] transition ${
                            pUploading
                              ? "cursor-not-allowed opacity-60"
                              : "cursor-pointer hover:bg-[#167BC0] hover:text-white"
                          }`}
                        >
                          {pUploading ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Uploading...
                            </>
                          ) : (
                            "Upload Image"
                          )}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/avif"
                            className="hidden"
                            disabled={pUploading}
                            onChange={async (e) => {
                              const input = e.currentTarget;
                              const file = input.files?.[0];
                              input.value = "";
                              if (!file) return;
                              await uploadProductImage(file, "add");
                            }}
                          />
                        </label>
                      </div>
                      {pUploadError && (
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          {pUploadError}
                        </p>
                      )}
                      {pUploadSuccess && !pUploadError && (
                        <p className="text-xs font-semibold text-emerald-700">
                          {pUploadSuccess}
                        </p>
                      )}
                      {pPreviewError && pImageUrl.trim() && (
                        <p className="text-xs font-semibold text-amber-700">
                          Preview could not load from this URL. Verify that the image URL is publicly accessible.
                        </p>
                      )}
                    </div>
                  </div>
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
                    disabled={pUploading}
                    className="rounded-full bg-[#102B50] px-6 py-2.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {pUploading ? "Uploading Image..." : "Save Product"}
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

            {editingProductId && (
              <form
                onSubmit={handleSaveEditedProduct}
                className="space-y-4 rounded-3xl border-2 border-[#167BC0]/30 bg-[#F4F9FC] p-6"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-extrabold text-[#102B50]">
                    Edit Product &amp; Pack Sizes
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingProductId(null)}
                    className="rounded-full p-1.5 text-slate-500 hover:bg-white"
                    aria-label="Close editor"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#64748B]">
                      Product Name *
                    </label>
                    <input
                      required
                      value={eName}
                      onChange={(e) => setEName(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#64748B]">
                      Category
                    </label>
                    <select
                      value={eCategory}
                      onChange={(e) => setECategory(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.is_active ? "" : "(Hidden)"}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2 rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-[#F4F9FC]">
                        {eImageUrl.trim() && !ePreviewError ? (
                          <img
                            key={eImageUrl.trim()}
                            src={eImageUrl.trim()}
                            alt={eName || "Product image preview"}
                            className="h-full w-full object-cover"
                            onError={() => setEPreviewError(true)}
                          />
                        ) : (
                          <ImageIcon className="h-6 w-6 text-slate-400" />
                        )}
                        {eUploading && (
                          <div className="absolute inset-0 flex items-center justify-center bg-white/80">
                            <Loader2 className="h-5 w-5 animate-spin text-[#167BC0]" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 space-y-2">
                        <label className="block text-[11px] font-bold text-[#64748B]">
                          Product Image URL (JPG, PNG, WebP, or AVIF, max 5 MB)
                        </label>
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <input
                            value={eImageUrl}
                            onChange={(e) => {
                              setEImageUrl(e.target.value);
                              setEPreviewError(false);
                              setEUploadError(null);
                              setEUploadSuccess(null);
                            }}
                            placeholder="https://images.brinzaa.com/products/..."
                            className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                          />
                          <label
                            className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#167BC0] bg-white px-4 py-2.5 text-center text-xs font-bold text-[#167BC0] transition ${
                              eUploading
                                ? "cursor-not-allowed opacity-60"
                                : "cursor-pointer hover:bg-[#167BC0] hover:text-white"
                            }`}
                          >
                            {eUploading ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                Uploading...
                              </>
                            ) : (
                              "Upload New Image"
                            )}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/avif"
                              className="hidden"
                              disabled={eUploading}
                              onChange={async (e) => {
                                const input = e.currentTarget;
                                const file = input.files?.[0];
                                input.value = "";
                                if (!file) return;
                                await uploadProductImage(file, "edit");
                              }}
                            />
                          </label>
                        </div>
                        {eUploadError && (
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            {eUploadError}
                          </p>
                        )}
                        {eUploadSuccess && !eUploadError && (
                          <p className="text-xs font-semibold text-emerald-700">
                            {eUploadSuccess}
                          </p>
                        )}
                        {ePreviewError && eImageUrl.trim() && (
                          <p className="text-xs font-semibold text-amber-700">
                            Preview could not load from this URL. Verify that the image URL is publicly accessible.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-bold text-[#64748B]">
                      Short Description *
                    </label>
                    <input
                      required
                      value={eShort}
                      onChange={(e) => setEShort(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-bold text-[#64748B]">
                      Full Description
                    </label>
                    <textarea
                      rows={3}
                      value={eDesc}
                      onChange={(e) => setEDesc(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-bold text-[#64748B]">
                      Product Highlights (one per line)
                    </label>
                    <textarea
                      rows={3}
                      value={eFeatures}
                      onChange={(e) => setEFeatures(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2 flex flex-wrap gap-5 text-xs font-bold text-[#172B49]">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={eActive}
                        onChange={(e) => setEActive(e.target.checked)}
                      />
                      Visible in Store
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={eFeatured}
                        onChange={(e) => setEFeatured(e.target.checked)}
                      />
                      Featured on Homepage
                    </label>
                  </div>
                </div>

                <div className="space-y-3 border-t border-slate-200 pt-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#102B50]">
                      Pack Sizes &amp; Pricing ({eVariants.length})
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setEVariants((prev) => [
                          ...prev,
                          {
                            sku: `BRZ-${Date.now().toString().slice(-4)}`,
                            label: "New Pack Size",
                            weight_grams: "1000",
                            price_pkr: "0",
                            compare_at_price_pkr: "",
                            stock_quantity: "0",
                            is_active: true,
                          },
                        ])
                      }
                      className="inline-flex items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-[11px] font-bold text-[#167BC0] shadow-sm hover:bg-[#167BC0] hover:text-white"
                    >
                      <Plus className="h-3 w-3" />
                      Add Pack Size
                    </button>
                  </div>

                  {eVariants.map((variant, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 sm:grid-cols-6"
                    >
                      <input
                        required
                        value={variant.label}
                        onChange={(e) =>
                          setEVariants((prev) =>
                            prev.map((v, i) =>
                              i === idx ? { ...v, label: e.target.value } : v
                            )
                          )
                        }
                        placeholder="Label (e.g. 1 kg Pack)"
                        className="col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none sm:col-span-2"
                      />
                      <input
                        required
                        value={variant.sku}
                        onChange={(e) =>
                          setEVariants((prev) =>
                            prev.map((v, i) =>
                              i === idx ? { ...v, sku: e.target.value } : v
                            )
                          )
                        }
                        placeholder="SKU"
                        className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
                      />
                      <input
                        required
                        type="number"
                        min={1}
                        value={variant.price_pkr}
                        onChange={(e) =>
                          setEVariants((prev) =>
                            prev.map((v, i) =>
                              i === idx ? { ...v, price_pkr: e.target.value } : v
                            )
                          )
                        }
                        placeholder="Price PKR"
                        className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
                      />
                      <input
                        required
                        type="number"
                        min={0}
                        value={variant.stock_quantity}
                        onChange={(e) =>
                          setEVariants((prev) =>
                            prev.map((v, i) =>
                              i === idx
                                ? { ...v, stock_quantity: e.target.value }
                                : v
                            )
                          )
                        }
                        placeholder="Stock"
                        className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
                      />
                      <div className="flex items-center justify-end gap-1.5">
                        <input
                          type="number"
                          min={0}
                          value={variant.compare_at_price_pkr}
                          onChange={(e) =>
                            setEVariants((prev) =>
                              prev.map((v, i) =>
                                i === idx
                                  ? {
                                      ...v,
                                      compare_at_price_pkr: e.target.value,
                                    }
                                  : v
                              )
                            )
                          }
                          placeholder="Was PKR"
                          title="Compare-at / original price (optional)"
                          className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs outline-none"
                        />
                        {eVariants.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setEVariants((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            aria-label="Remove pack size"
                            className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={eUploading}
                    className="rounded-full bg-[#102B50] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#167BC0] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {eUploading ? "Uploading Image..." : "Save Changes"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingProductId(null)}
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
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={p.images[0]?.url || "/images/brinzaa-packshot.jpg"}
                            alt={p.name}
                            className="h-10 w-10 rounded-xl object-cover bg-[#F4F9FC]"
                          />
                          <div>
                            <p className="font-bold text-[#102B50]">{p.name}</p>
                            {!p.is_active && (
                              <span className="text-[10px] font-bold uppercase text-amber-700">
                                Hidden from Store
                              </span>
                            )}
                          </div>
                        </div>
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
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEditProduct(p)}
                            className="inline-flex items-center gap-1 rounded-full bg-[#F4F9FC] px-3 py-1.5 text-xs font-bold text-[#102B50] hover:bg-[#167BC0] hover:text-white"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          {confirmDeleteProductId === p.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(p.id)}
                                className="rounded-full bg-rose-600 px-3 py-1.5 text-[11px] font-bold text-white"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteProductId(null)}
                                className="rounded-full border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-[#64748B]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteProductId(p.id)}
                              className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              aria-label="Delete product"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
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
                        {formatDate(order.created_at)} ·{" "}
                        {PAYMENT_METHOD_LABELS[order.payment_method] ||
                          order.payment_method.toUpperCase()}{" "}
                        ·{" "}
                        <span className="font-semibold tabular-nums text-[#102B50]">
                          {formatPkr(order.total_pkr)}
                        </span>
                      </p>
                      {order.payment_reference && (
                        <p className="mt-1 text-xs font-semibold tabular-nums text-[#167BC0]">
                          Payment Ref / TID: {order.payment_reference}
                        </p>
                      )}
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

                  {/* Ordered items */}
                  {order.items?.length > 0 && (
                    <div className="mt-4 rounded-2xl bg-[#F4F9FC] p-4 text-xs">
                      <ul className="divide-y divide-slate-200/70">
                        {order.items.map((item) => (
                          <li
                            key={item.id}
                            className="flex items-center justify-between py-1.5"
                          >
                            <span className="font-semibold text-[#102B50]">
                              {item.product_name} ({item.variant_label}) ×{" "}
                              {item.quantity}
                            </span>
                            <span className="font-bold text-[#172B49]">
                              {formatPkr(item.line_total_pkr)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2 text-[11px] text-[#64748B]">
                        <span>
                          Subtotal: {formatPkr(order.subtotal_pkr)} • Shipping:{" "}
                          {order.shipping_pkr === 0
                            ? "Free"
                            : formatPkr(order.shipping_pkr)}
                        </span>
                        {order.order_notes && (
                          <span className="italic text-[#172B49]">
                            Note: &ldquo;{order.order_notes}&rdquo;
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Courier / Tracking update */}
                  <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <input
                      value={trackingDrafts[order.id] ?? order.tracking_note ?? ""}
                      onChange={(e) =>
                        setTrackingDrafts((prev) => ({
                          ...prev,
                          [order.id]: e.target.value,
                        }))
                      }
                      placeholder="Courier / tracking update shown to customer on Track Order page..."
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs outline-none focus:border-[#167BC0]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateOrder(order.id, {
                          tracking_note:
                            trackingDrafts[order.id] ?? order.tracking_note ?? "",
                        })
                      }
                      className="rounded-full bg-[#102B50] px-4 py-2 text-xs font-bold text-white hover:bg-[#167BC0]"
                    >
                      Save Update
                    </button>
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

        {/* INBOX & NEWSLETTER SUBSCRIBERS */}
        {tab === "inbox" && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <h2 className="text-lg font-bold text-[#102B50]">
                Contact Inquiries ({messages.length})
              </h2>
              {messages.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-slate-200 bg-[#F4F9FC]/60 p-10 text-center text-sm text-[#64748B]">
                  No contact messages received yet.
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-bold text-[#102B50]">{msg.name}</p>
                        <p className="text-xs text-[#64748B]">
                          <a
                            href={`mailto:${msg.email}`}
                            className="hover:text-[#167BC0] hover:underline"
                          >
                            {msg.email}
                          </a>
                          {msg.phone ? ` • ${msg.phone}` : ""} •{" "}
                          {formatDate(msg.created_at)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteMessage(msg.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Delete message"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    {msg.subject && (
                      <p className="mt-2.5 text-xs font-bold uppercase tracking-wide text-[#167BC0]">
                        {msg.subject}
                      </p>
                    )}
                    <p className="mt-1.5 whitespace-pre-line text-sm text-[#172B49]">
                      {msg.message}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-4 lg:col-span-5">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#102B50]">
                  Newsletter ({subscribers.length})
                </h2>
                {subscribers.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportSubscribersCsv}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F9FC] px-3.5 py-1.5 text-xs font-bold text-[#102B50] hover:bg-[#167BC0] hover:text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </button>
                )}
              </div>
              <div className="rounded-3xl border border-slate-100 bg-[#F4F9FC] p-5">
                {subscribers.length === 0 ? (
                  <p className="py-6 text-center text-sm text-[#64748B]">
                    No newsletter subscribers yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-200/70 text-sm">
                    {subscribers.map((sub) => (
                      <li
                        key={sub.id}
                        className="flex items-center justify-between gap-2 py-2.5"
                      >
                        <span className="inline-flex min-w-0 items-center gap-2 font-medium text-[#102B50]">
                          <Mail className="h-3.5 w-3.5 shrink-0 text-[#167BC0]" />
                          <span className="truncate">{sub.email}</span>
                        </span>
                        <span className="shrink-0 text-[11px] text-[#64748B]">
                          {formatDate(sub.consented_at)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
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
              {/* Pakistan Payment Methods */}
              <div className="space-y-4 border-t border-slate-200 pt-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#102B50]">
                    Payment Methods (Checkout)
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">
                    Cash on Delivery is always active. Enable JazzCash,
                    EasyPaisa, or Bank Transfer and enter your real account
                    details below so customers can pay and submit their TID.
                  </p>
                </div>

                {/* JazzCash */}
                <div className="space-y-2.5 rounded-2xl border border-slate-200/80 bg-white p-4">
                  <label className="flex items-center gap-2 text-xs font-bold text-[#102B50]">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.jazzcash_enabled)}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          jazzcash_enabled: e.target.checked,
                        })
                      }
                    />
                    Enable JazzCash Transfer
                  </label>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      value={settings.jazzcash_title || ""}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          jazzcash_title: e.target.value,
                        })
                      }
                      placeholder="Account Title"
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
                    />
                    <input
                      value={settings.jazzcash_number || ""}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          jazzcash_number: e.target.value,
                        })
                      }
                      placeholder="JazzCash Mobile Number"
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
                    />
                  </div>
                </div>

                {/* EasyPaisa */}
                <div className="space-y-2.5 rounded-2xl border border-slate-200/80 bg-white p-4">
                  <label className="flex items-center gap-2 text-xs font-bold text-[#102B50]">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.easypaisa_enabled)}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          easypaisa_enabled: e.target.checked,
                        })
                      }
                    />
                    Enable EasyPaisa Transfer
                  </label>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      value={settings.easypaisa_title || ""}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          easypaisa_title: e.target.value,
                        })
                      }
                      placeholder="Account Title"
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
                    />
                    <input
                      value={settings.easypaisa_number || ""}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          easypaisa_number: e.target.value,
                        })
                      }
                      placeholder="EasyPaisa Mobile Number"
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
                    />
                  </div>
                </div>

                {/* Bank Transfer */}
                <div className="space-y-2.5 rounded-2xl border border-slate-200/80 bg-white p-4">
                  <label className="flex items-center gap-2 text-xs font-bold text-[#102B50]">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.bank_enabled)}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          bank_enabled: e.target.checked,
                        })
                      }
                    />
                    Enable Direct Bank Transfer (Raast / IBFT)
                  </label>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      value={settings.bank_name || ""}
                      onChange={(e) =>
                        setSettings({ ...settings, bank_name: e.target.value })
                      }
                      placeholder="Bank Name (e.g. Meezan Bank)"
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
                    />
                    <input
                      value={settings.bank_title || ""}
                      onChange={(e) =>
                        setSettings({ ...settings, bank_title: e.target.value })
                      }
                      placeholder="Account Title"
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
                    />
                    <input
                      value={settings.bank_account || ""}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          bank_account: e.target.value,
                        })
                      }
                      placeholder="Account Number"
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
                    />
                    <input
                      value={settings.bank_iban || ""}
                      onChange={(e) =>
                        setSettings({ ...settings, bank_iban: e.target.value })
                      }
                      placeholder="IBAN (optional)"
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="rounded-full bg-[#102B50] px-6 py-3 text-xs font-semibold text-white hover:bg-[#167BC0]"
              >
                Save Website &amp; Payment Settings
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
