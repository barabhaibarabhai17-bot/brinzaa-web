import fs from "fs";
import path from "path";
import crypto from "crypto";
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
  ReviewStatus,
  SavedAddress,
  SiteSettings,
  UserProfile,
} from "@/types";
import {
  SEED_CATEGORIES,
  SEED_FAQS,
  SEED_PRODUCTS,
  SEED_SETTINGS,
} from "./seed";
import { hashPassword, verifyPassword } from "./auth";
import {
  createAdminSupabaseClient,
  isSupabaseAdminConfigured,
} from "./supabase/admin";
import { generateOrderNumber, normalizePakistanPhone, slugify } from "./format";

interface LocalUser extends UserProfile {
  password_hash: string;
}

interface LocalStoreData {
  categories: Category[];
  products: Product[];
  orders: Order[];
  reviews: Review[];
  faqs: FaqItem[];
  site_settings: SiteSettings;
  newsletter_subscribers: NewsletterSubscriber[];
  contact_messages: ContactMessage[];
  users: LocalUser[];
  saved_addresses: SavedAddress[];
}

const DATA_DIR =
  process.env.NETLIFY || process.env.VERCEL
    ? path.join("/tmp", ".brinzaa-data")
    : path.join(process.cwd(), ".brinzaa-data");
const STORE_FILE = path.join(DATA_DIR, "store.json");

let memoryStore: LocalStoreData | null = null;

function createInitialStore(): LocalStoreData {
  return {
    categories: structuredClone(SEED_CATEGORIES),
    products: structuredClone(SEED_PRODUCTS),
    orders: [],
    reviews: [],
    faqs: structuredClone(SEED_FAQS),
    site_settings: structuredClone(SEED_SETTINGS),
    newsletter_subscribers: [],
    contact_messages: [],
    users: [],
    saved_addresses: [],
  };
}

function readLocalStore(): LocalStoreData {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, "utf8");
      const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
      memoryStore = {
        ...createInitialStore(),
        ...parsed,
      };
      return memoryStore;
    }
    if (memoryStore) return memoryStore;
    const initial = createInitialStore();
    memoryStore = initial;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), "utf8");
    } catch {
      // Read-only filesystem fallback: keep in-memory store
    }
    return initial;
  } catch {
    if (!memoryStore) memoryStore = createInitialStore();
    return memoryStore;
  }
}

function writeLocalStore(data: LocalStoreData): void {
  memoryStore = data;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), "utf8");
  } catch {
    // Read-only filesystem fallback: data remains in memory for this instance
  }
}

function attachReviewStats(products: Product[], reviews: Review[]): Product[] {
  return products.map((product) => {
    const approved = reviews.filter(
      (r) => r.product_id === product.id && r.status === "approved"
    );
    const count = approved.length;
    const avg =
      count > 0
        ? Math.round(
            (approved.reduce((sum, r) => sum + r.rating, 0) / count) * 10
          ) / 10
        : null;
    return {
      ...product,
      approved_review_count: count,
      average_rating: avg,
    };
  });
}

// ============================================================================
// SITE SETTINGS
// ============================================================================
export async function getSiteSettings(): Promise<SiteSettings> {
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { data } = await admin
        .from("site_settings")
        .select("*")
        .eq("id", 1)
        .maybeSingle();
      if (data) {
        return {
          announcement_text: data.announcement_text,
          announcement_enabled: data.announcement_enabled,
          hero_headline: data.hero_headline,
          hero_subtext: data.hero_subtext,
          about_headline: data.about_headline,
          about_body: data.about_body,
          contact_email: data.contact_email,
          contact_phone: data.contact_phone,
          contact_address: data.contact_address,
          instagram_url: data.instagram_url,
          facebook_url: data.facebook_url,
          whatsapp_number: data.whatsapp_number,
          shipping_fee_pkr: Number(data.shipping_fee_pkr),
          free_shipping_threshold_pkr: Number(data.free_shipping_threshold_pkr),
          theme_preset: data.theme_preset || "signature-blue",
          jazzcash_enabled: Boolean(data.jazzcash_enabled),
          jazzcash_title: data.jazzcash_title || "",
          jazzcash_number: data.jazzcash_number || "",
          easypaisa_enabled: Boolean(data.easypaisa_enabled),
          easypaisa_title: data.easypaisa_title || "",
          easypaisa_number: data.easypaisa_number || "",
          bank_enabled: Boolean(data.bank_enabled),
          bank_name: data.bank_name || "",
          bank_title: data.bank_title || "",
          bank_account: data.bank_account || "",
          bank_iban: data.bank_iban || "",
          updated_at: data.updated_at,
        };
      }
    }
  }
  return readLocalStore().site_settings;
}

export async function updateSiteSettings(
  patch: Partial<SiteSettings>
): Promise<SiteSettings> {
  const updatedAt = new Date().toISOString();
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const current = await getSiteSettings();
      const next = { ...current, ...patch, updated_at: updatedAt };
      await admin.from("site_settings").upsert({ id: 1, ...next });
      return next;
    }
  }
  const store = readLocalStore();
  store.site_settings = {
    ...store.site_settings,
    ...patch,
    updated_at: updatedAt,
  };
  writeLocalStore(store);
  return store.site_settings;
}

// ============================================================================
// CATEGORIES
// ============================================================================
export async function getCategories(includeInactive = false): Promise<Category[]> {
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      let query = admin
        .from("categories")
        .select("*")
        .order("sort_order", { ascending: true });
      if (!includeInactive) query = query.eq("is_active", true);
      const { data } = await query;
      if (data) return data as Category[];
    }
  }
  const categories = readLocalStore().categories.sort(
    (a, b) => a.sort_order - b.sort_order
  );
  return includeInactive ? categories : categories.filter((c) => c.is_active);
}

// ============================================================================
// PRODUCTS
// ============================================================================
export async function getProducts(options?: {
  includeInactive?: boolean;
  featuredOnly?: boolean;
  categorySlug?: string;
  search?: string;
}): Promise<Product[]> {
  const { includeInactive = false, featuredOnly = false, categorySlug, search } =
    options || {};

  let products: Product[] = [];
  let reviews: Review[] = [];
  let categories: Category[] = [];

  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const [{ data: prodRows }, { data: revRows }, { data: catRows }] =
        await Promise.all([
          admin
            .from("products")
            .select(
              "*, product_variants(*), product_images(*)"
            )
            .order("created_at", { ascending: false }),
          admin.from("reviews").select("*").eq("status", "approved"),
          admin.from("categories").select("*"),
        ]);

      categories = (catRows || []) as Category[];
      reviews = (revRows || []) as Review[];

      products = (prodRows || []).map((row) => {
        const cat = categories.find((c) => c.id === row.category_id);
        return {
          id: row.id,
          category_id: row.category_id || "",
          category_name: cat?.name || "Washing Powder",
          category_slug: cat?.slug || "washing-powder",
          name: row.name,
          slug: row.slug,
          short_description: row.short_description,
          description: row.description,
          verified_features: row.verified_features || [],
          is_featured: row.is_featured,
          is_active: row.is_active,
          created_at: row.created_at,
          updated_at: row.updated_at,
          variants: (row.product_variants || []).map((v: Record<string, unknown>) => ({
            id: String(v.id),
            product_id: String(v.product_id),
            sku: String(v.sku),
            label: String(v.label),
            weight_grams: Number(v.weight_grams || 0),
            price_pkr: Number(v.price_pkr || 0),
            compare_at_price_pkr:
              v.compare_at_price_pkr !== null && v.compare_at_price_pkr !== undefined
                ? Number(v.compare_at_price_pkr)
                : null,
            stock_quantity: Number(v.stock_quantity || 0),
            is_active: Boolean(v.is_active),
          })),
          images: (row.product_images || []).sort(
            (a: { sort_order: number }, b: { sort_order: number }) =>
              a.sort_order - b.sort_order
          ),
        };
      });
    }
  } else {
    const store = readLocalStore();
    categories = store.categories;
    reviews = store.reviews;
    products = store.products.map((p) => {
      const cat = categories.find((c) => c.id === p.category_id);
      return {
        ...p,
        category_name: cat?.name || p.category_name || "Washing Powder",
        category_slug: cat?.slug || p.category_slug || "washing-powder",
      };
    });
  }

  let result = attachReviewStats(products, reviews);

  if (!includeInactive) {
    result = result.filter((p) => p.is_active);
  }
  if (featuredOnly) {
    result = result.filter((p) => p.is_featured);
  }
  if (categorySlug && categorySlug !== "all") {
    result = result.filter((p) => p.category_slug === categorySlug);
  }
  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    result = result.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.short_description.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.variants.some(
          (v) =>
            v.label.toLowerCase().includes(q) ||
            v.sku.toLowerCase().includes(q)
        )
    );
  }

  return result;
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const all = await getProducts({ includeInactive: false });
  return all.find((p) => p.slug === slug) || null;
}

export async function getProductById(id: string): Promise<Product | null> {
  const all = await getProducts({ includeInactive: true });
  return all.find((p) => p.id === id) || null;
}

export interface UpsertProductInput {
  name: string;
  slug?: string;
  category_id: string;
  short_description: string;
  description: string;
  verified_features: string[];
  is_featured: boolean;
  is_active: boolean;
  image_url: string;
  image_alt: string;
  variants: {
    id?: string;
    sku: string;
    label: string;
    weight_grams: number;
    price_pkr: number;
    compare_at_price_pkr?: number | null;
    stock_quantity: number;
    is_active?: boolean;
  }[];
}

export async function createProduct(input: UpsertProductInput): Promise<Product> {
  const now = new Date().toISOString();
  const baseSlug = slugify(input.slug || input.name) || `product-${Date.now()}`;

  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { data: prod, error } = await admin
        .from("products")
        .insert({
          category_id: input.category_id || null,
          name: input.name,
          slug: baseSlug,
          short_description: input.short_description,
          description: input.description,
          verified_features: input.verified_features,
          is_featured: input.is_featured,
          is_active: input.is_active,
          updated_at: now,
        })
        .select()
        .single();
      if (error || !prod) throw new Error(error?.message || "Failed to create product");

      if (input.image_url) {
        await admin.from("product_images").insert({
          product_id: prod.id,
          url: input.image_url,
          alt_text: input.image_alt || input.name,
          sort_order: 1,
        });
      }

      if (input.variants.length > 0) {
        await admin.from("product_variants").insert(
          input.variants.map((v) => ({
            product_id: prod.id,
            sku: v.sku,
            label: v.label,
            weight_grams: v.weight_grams,
            price_pkr: v.price_pkr,
            compare_at_price_pkr: v.compare_at_price_pkr ?? null,
            stock_quantity: v.stock_quantity,
            is_active: v.is_active ?? true,
          }))
        );
      }

      const created = await getProductById(prod.id);
      if (!created) throw new Error("Created product could not be reloaded");
      return created;
    }
  }

  const store = readLocalStore();
  const productId = `prod-${crypto.randomUUID()}`;
  const uniqueSlug = store.products.some((p) => p.slug === baseSlug)
    ? `${baseSlug}-${Date.now().toString().slice(-4)}`
    : baseSlug;
  const cat = store.categories.find((c) => c.id === input.category_id);

  const product: Product = {
    id: productId,
    category_id: input.category_id,
    category_name: cat?.name || "Washing Powder",
    category_slug: cat?.slug || "washing-powder",
    name: input.name,
    slug: uniqueSlug,
    short_description: input.short_description,
    description: input.description,
    verified_features: input.verified_features,
    is_featured: input.is_featured,
    is_active: input.is_active,
    created_at: now,
    updated_at: now,
    variants: input.variants.map((v) => ({
      id: v.id || `var-${crypto.randomUUID()}`,
      product_id: productId,
      sku: v.sku,
      label: v.label,
      weight_grams: v.weight_grams,
      price_pkr: v.price_pkr,
      compare_at_price_pkr: v.compare_at_price_pkr ?? null,
      stock_quantity: v.stock_quantity,
      is_active: v.is_active ?? true,
    })),
    images: input.image_url
      ? [
          {
            id: `img-${crypto.randomUUID()}`,
            product_id: productId,
            url: input.image_url,
            alt_text: input.image_alt || input.name,
            sort_order: 1,
          },
        ]
      : [],
    approved_review_count: 0,
    average_rating: null,
  };

  store.products.unshift(product);
  writeLocalStore(store);
  return product;
}

export async function updateProduct(
  id: string,
  input: Partial<UpsertProductInput>
): Promise<Product | null> {
  const now = new Date().toISOString();

  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const patch: Record<string, unknown> = { updated_at: now };
      if (input.name !== undefined) patch.name = input.name;
      if (input.slug !== undefined) patch.slug = slugify(input.slug);
      if (input.category_id !== undefined) patch.category_id = input.category_id || null;
      if (input.short_description !== undefined)
        patch.short_description = input.short_description;
      if (input.description !== undefined) patch.description = input.description;
      if (input.verified_features !== undefined)
        patch.verified_features = input.verified_features;
      if (input.is_featured !== undefined) patch.is_featured = input.is_featured;
      if (input.is_active !== undefined) patch.is_active = input.is_active;

      await admin.from("products").update(patch).eq("id", id);

      if (input.image_url) {
        await admin.from("product_images").delete().eq("product_id", id);
        await admin.from("product_images").insert({
          product_id: id,
          url: input.image_url,
          alt_text: input.image_alt || input.name || "BRINZAA Product",
          sort_order: 1,
        });
      }

      if (input.variants) {
        await admin.from("product_variants").delete().eq("product_id", id);
        await admin.from("product_variants").insert(
          input.variants.map((v) => ({
            product_id: id,
            sku: v.sku,
            label: v.label,
            weight_grams: v.weight_grams,
            price_pkr: v.price_pkr,
            compare_at_price_pkr: v.compare_at_price_pkr ?? null,
            stock_quantity: v.stock_quantity,
            is_active: v.is_active ?? true,
          }))
        );
      }

      return getProductById(id);
    }
  }

  const store = readLocalStore();
  const idx = store.products.findIndex((p) => p.id === id);
  if (idx === -1) return null;

  const existing = store.products[idx];
  const cat = input.category_id
    ? store.categories.find((c) => c.id === input.category_id)
    : undefined;

  const updated: Product = {
    ...existing,
    name: input.name ?? existing.name,
    slug: input.slug ? slugify(input.slug) : existing.slug,
    category_id: input.category_id ?? existing.category_id,
    category_name: cat?.name ?? existing.category_name,
    category_slug: cat?.slug ?? existing.category_slug,
    short_description: input.short_description ?? existing.short_description,
    description: input.description ?? existing.description,
    verified_features: input.verified_features ?? existing.verified_features,
    is_featured: input.is_featured ?? existing.is_featured,
    is_active: input.is_active ?? existing.is_active,
    updated_at: now,
    images:
      input.image_url !== undefined
        ? input.image_url
          ? [
              {
                id: existing.images[0]?.id || `img-${crypto.randomUUID()}`,
                product_id: id,
                url: input.image_url,
                alt_text: input.image_alt || input.name || existing.name,
                sort_order: 1,
              },
            ]
          : []
        : existing.images,
    variants: input.variants
      ? input.variants.map((v) => ({
          id: v.id || `var-${crypto.randomUUID()}`,
          product_id: id,
          sku: v.sku,
          label: v.label,
          weight_grams: v.weight_grams,
          price_pkr: v.price_pkr,
          compare_at_price_pkr: v.compare_at_price_pkr ?? null,
          stock_quantity: v.stock_quantity,
          is_active: v.is_active ?? true,
        }))
      : existing.variants,
  };

  store.products[idx] = updated;
  writeLocalStore(store);
  return updated;
}

export async function deleteProduct(id: string): Promise<boolean> {
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { error } = await admin.from("products").delete().eq("id", id);
      return !error;
    }
  }
  const store = readLocalStore();
  const prevLen = store.products.length;
  store.products = store.products.filter((p) => p.id !== id);
  if (store.products.length === prevLen) return false;
  writeLocalStore(store);
  return true;
}

// ============================================================================
// ORDERS
// ============================================================================
export interface CreateOrderInput {
  user_id?: string | null;
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  province: string;
  city: string;
  address_line: string;
  postal_code?: string;
  order_notes?: string;
  payment_method: "cod" | "jazzcash" | "easypaisa" | "bank_transfer" | "online";
  payment_reference?: string;
  items: {
    product_id: string;
    variant_id: string;
    quantity: number;
  }[];
}

export async function createOrder(input: CreateOrderInput): Promise<Order> {
  const settings = await getSiteSettings();
  const products = await getProducts({ includeInactive: false });
  const now = new Date().toISOString();

  // Server-side price & stock verification
  const resolvedItems: {
    product_id: string;
    variant_id: string;
    product_name: string;
    variant_label: string;
    sku: string;
    unit_price_pkr: number;
    quantity: number;
    line_total_pkr: number;
  }[] = [];

  for (const reqItem of input.items) {
    const product = products.find((p) => p.id === reqItem.product_id);
    if (!product) {
      throw new Error("One of the selected products is no longer available.");
    }
    const variant = product.variants.find(
      (v) => v.id === reqItem.variant_id && v.is_active
    );
    if (!variant) {
      throw new Error(`Selected pack size for ${product.name} is unavailable.`);
    }
    if (reqItem.quantity <= 0 || reqItem.quantity > variant.stock_quantity) {
      throw new Error(
        `Insufficient stock for ${product.name} (${variant.label}). Available: ${variant.stock_quantity}.`
      );
    }

    const lineTotal = variant.price_pkr * reqItem.quantity;
    resolvedItems.push({
      product_id: product.id,
      variant_id: variant.id,
      product_name: product.name,
      variant_label: variant.label,
      sku: variant.sku,
      unit_price_pkr: variant.price_pkr,
      quantity: reqItem.quantity,
      line_total_pkr: lineTotal,
    });
  }

  const subtotal = resolvedItems.reduce((sum, i) => sum + i.line_total_pkr, 0);
  const shipping =
    settings.free_shipping_threshold_pkr > 0 &&
    subtotal >= settings.free_shipping_threshold_pkr
      ? 0
      : settings.shipping_fee_pkr;
  const total = subtotal + shipping;
  const orderNumber = generateOrderNumber();

  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { data: orderRow, error } = await admin
        .from("orders")
        .insert({
          order_number: orderNumber,
          user_id: input.user_id || null,
          customer_name: input.customer_name,
          customer_phone: input.customer_phone,
          customer_email: input.customer_email || "",
          province: input.province,
          city: input.city,
          address_line: input.address_line,
          postal_code: input.postal_code || "",
          order_notes: input.order_notes || "",
          payment_method: input.payment_method,
          payment_status: "pending",
          payment_reference: input.payment_reference?.trim() || "",
          order_status: "pending",
          subtotal_pkr: subtotal,
          shipping_pkr: shipping,
          total_pkr: total,
          tracking_note: "",
          updated_at: now,
        })
        .select()
        .single();

      if (error || !orderRow) {
        throw new Error(error?.message || "Failed to save order.");
      }

      await admin.from("order_items").insert(
        resolvedItems.map((item) => ({
          order_id: orderRow.id,
          ...item,
        }))
      );

      // Decrement stock safely
      for (const item of resolvedItems) {
        const product = products.find((p) => p.id === item.product_id);
        const variant = product?.variants.find((v) => v.id === item.variant_id);
        if (variant) {
          await admin
            .from("product_variants")
            .update({
              stock_quantity: Math.max(0, variant.stock_quantity - item.quantity),
            })
            .eq("id", variant.id);
        }
      }

      const full = await getOrderById(orderRow.id);
      if (!full) throw new Error("Failed to load created order.");
      return full;
    }
  }

  const store = readLocalStore();
  const orderId = `ord-${crypto.randomUUID()}`;
  const order: Order = {
    id: orderId,
    order_number: orderNumber,
    user_id: input.user_id || null,
    customer_name: input.customer_name,
    customer_phone: input.customer_phone,
    customer_email: input.customer_email || "",
    province: input.province,
    city: input.city,
    address_line: input.address_line,
    postal_code: input.postal_code || "",
    order_notes: input.order_notes || "",
    payment_method: input.payment_method,
    payment_status: "pending",
    payment_reference: input.payment_reference?.trim() || "",
    order_status: "pending",
    subtotal_pkr: subtotal,
    shipping_pkr: shipping,
    total_pkr: total,
    tracking_note: "",
    created_at: now,
    updated_at: now,
    items: resolvedItems.map((item) => ({
      id: `oi-${crypto.randomUUID()}`,
      order_id: orderId,
      ...item,
    })),
  };

  // Decrement inventory
  for (const item of resolvedItems) {
    const p = store.products.find((pr) => pr.id === item.product_id);
    const v = p?.variants.find((vr) => vr.id === item.variant_id);
    if (v) {
      v.stock_quantity = Math.max(0, v.stock_quantity - item.quantity);
    }
  }

  store.orders.unshift(order);
  writeLocalStore(store);
  return order;
}

export async function getOrders(userId?: string): Promise<Order[]> {
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      let query = admin
        .from("orders")
        .select("*, order_items(*)")
        .order("created_at", { ascending: false });
      if (userId) query = query.eq("user_id", userId);
      const { data } = await query;
      if (data) {
        return data.map((row) => ({
          ...row,
          subtotal_pkr: Number(row.subtotal_pkr),
          shipping_pkr: Number(row.shipping_pkr),
          total_pkr: Number(row.total_pkr),
          items: (row.order_items || []).map((i: Record<string, unknown>) => ({
            ...i,
            unit_price_pkr: Number(i.unit_price_pkr),
            line_total_pkr: Number(i.line_total_pkr),
          })),
        })) as Order[];
      }
    }
  }
  const orders = readLocalStore().orders;
  return userId ? orders.filter((o) => o.user_id === userId) : orders;
}

export async function getOrderById(id: string): Promise<Order | null> {
  const orders = await getOrders();
  return orders.find((o) => o.id === id) || null;
}

export async function getOrderByNumber(orderNumber: string): Promise<Order | null> {
  const target = orderNumber.trim().toUpperCase();
  const orders = await getOrders();
  return orders.find((o) => o.order_number.toUpperCase() === target) || null;
}

export async function trackOrder(
  orderNumber: string,
  phone: string
): Promise<Order | null> {
  const order = await getOrderByNumber(orderNumber);
  if (!order) return null;
  const cleanInput = normalizePakistanPhone(phone).replace(/^\+92/, "0");
  const cleanSaved = normalizePakistanPhone(order.customer_phone).replace(
    /^\+92/,
    "0"
  );
  if (!cleanInput || cleanInput !== cleanSaved) return null;
  return order;
}

export async function updateOrder(
  id: string,
  patch: {
    order_status?: OrderStatus;
    payment_status?: PaymentStatus;
    payment_reference?: string;
    tracking_note?: string;
  }
): Promise<Order | null> {
  const updatedAt = new Date().toISOString();
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      await admin
        .from("orders")
        .update({ ...patch, updated_at: updatedAt })
        .eq("id", id);
      return getOrderById(id);
    }
  }
  const store = readLocalStore();
  const idx = store.orders.findIndex((o) => o.id === id);
  if (idx === -1) return null;
  store.orders[idx] = {
    ...store.orders[idx],
    ...patch,
    updated_at: updatedAt,
  };
  writeLocalStore(store);
  return store.orders[idx];
}

// ============================================================================
// REVIEWS (Strictly moderated before publication)
// ============================================================================
export async function getReviews(options?: {
  status?: ReviewStatus;
  productId?: string;
}): Promise<Review[]> {
  const { status, productId } = options || {};
  let reviews: Review[] = [];
  let products: Product[] = [];

  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      let query = admin
        .from("reviews")
        .select("*")
        .order("created_at", { ascending: false });
      if (status) query = query.eq("status", status);
      if (productId) query = query.eq("product_id", productId);
      const [{ data: revData }, { data: prodData }] = await Promise.all([
        query,
        admin.from("products").select("id, name"),
      ]);
      const nameMap = new Map(
        (prodData || []).map((p: { id: string; name: string }) => [p.id, p.name])
      );
      return (revData || []).map((r) => ({
        ...r,
        product_name: nameMap.get(r.product_id) || "BRINZAA Product",
      })) as Review[];
    }
  }

  const store = readLocalStore();
  products = store.products;
  reviews = store.reviews;
  if (status) reviews = reviews.filter((r) => r.status === status);
  if (productId) reviews = reviews.filter((r) => r.product_id === productId);
  return reviews.map((r) => ({
    ...r,
    product_name:
      products.find((p) => p.id === r.product_id)?.name || "BRINZAA Product",
  }));
}

export async function createReview(input: {
  product_id: string;
  author_name: string;
  city?: string;
  rating: number;
  title?: string;
  comment: string;
}): Promise<Review> {
  const now = new Date().toISOString();
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { data, error } = await admin
        .from("reviews")
        .insert({
          product_id: input.product_id,
          author_name: input.author_name,
          city: input.city || "",
          rating: input.rating,
          title: input.title || "",
          comment: input.comment,
          status: "pending",
        })
        .select()
        .single();
      if (error || !data) throw new Error(error?.message || "Failed to submit review");
      return data as Review;
    }
  }
  const store = readLocalStore();
  const review: Review = {
    id: `rev-${crypto.randomUUID()}`,
    product_id: input.product_id,
    author_name: input.author_name,
    city: input.city || "",
    rating: input.rating,
    title: input.title || "",
    comment: input.comment,
    status: "pending",
    created_at: now,
  };
  store.reviews.unshift(review);
  writeLocalStore(store);
  return review;
}

export async function updateReviewStatus(
  id: string,
  status: ReviewStatus
): Promise<Review | null> {
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { data } = await admin
        .from("reviews")
        .update({ status })
        .eq("id", id)
        .select()
        .single();
      return (data as Review) || null;
    }
  }
  const store = readLocalStore();
  const idx = store.reviews.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  store.reviews[idx].status = status;
  writeLocalStore(store);
  return store.reviews[idx];
}

export async function deleteReview(id: string): Promise<boolean> {
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { error } = await admin.from("reviews").delete().eq("id", id);
      return !error;
    }
  }
  const store = readLocalStore();
  const prev = store.reviews.length;
  store.reviews = store.reviews.filter((r) => r.id !== id);
  if (store.reviews.length === prev) return false;
  writeLocalStore(store);
  return true;
}

// ============================================================================
// FAQS
// ============================================================================
export async function getFaqs(includeInactive = false): Promise<FaqItem[]> {
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      let query = admin
        .from("faqs")
        .select("*")
        .order("sort_order", { ascending: true });
      if (!includeInactive) query = query.eq("is_active", true);
      const { data } = await query;
      if (data) return data as FaqItem[];
    }
  }
  const faqs = readLocalStore().faqs.sort((a, b) => a.sort_order - b.sort_order);
  return includeInactive ? faqs : faqs.filter((f) => f.is_active);
}

export async function saveFaq(input: {
  id?: string;
  question: string;
  answer: string;
  sort_order?: number;
  is_active?: boolean;
}): Promise<FaqItem> {
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      if (input.id) {
        const { data } = await admin
          .from("faqs")
          .update({
            question: input.question,
            answer: input.answer,
            sort_order: input.sort_order ?? 1,
            is_active: input.is_active ?? true,
          })
          .eq("id", input.id)
          .select()
          .single();
        return data as FaqItem;
      }
      const { data } = await admin
        .from("faqs")
        .insert({
          question: input.question,
          answer: input.answer,
          sort_order: input.sort_order ?? 10,
          is_active: input.is_active ?? true,
        })
        .select()
        .single();
      return data as FaqItem;
    }
  }

  const store = readLocalStore();
  if (input.id) {
    const idx = store.faqs.findIndex((f) => f.id === input.id);
    if (idx !== -1) {
      store.faqs[idx] = {
        ...store.faqs[idx],
        question: input.question,
        answer: input.answer,
        sort_order: input.sort_order ?? store.faqs[idx].sort_order,
        is_active: input.is_active ?? store.faqs[idx].is_active,
      };
      writeLocalStore(store);
      return store.faqs[idx];
    }
  }
  const created: FaqItem = {
    id: `faq-${crypto.randomUUID()}`,
    question: input.question,
    answer: input.answer,
    sort_order: input.sort_order ?? store.faqs.length + 1,
    is_active: input.is_active ?? true,
  };
  store.faqs.push(created);
  writeLocalStore(store);
  return created;
}

export async function deleteFaq(id: string): Promise<boolean> {
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { error } = await admin.from("faqs").delete().eq("id", id);
      return !error;
    }
  }
  const store = readLocalStore();
  const prev = store.faqs.length;
  store.faqs = store.faqs.filter((f) => f.id !== id);
  if (store.faqs.length === prev) return false;
  writeLocalStore(store);
  return true;
}

// ============================================================================
// NEWSLETTER & CONTACT
// ============================================================================
export async function subscribeNewsletter(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      await admin
        .from("newsletter_subscribers")
        .upsert({ email: normalized }, { onConflict: "email" });
      return;
    }
  }
  const store = readLocalStore();
  if (!store.newsletter_subscribers.some((s) => s.email === normalized)) {
    store.newsletter_subscribers.push({
      id: `sub-${crypto.randomUUID()}`,
      email: normalized,
      consented_at: new Date().toISOString(),
    });
    writeLocalStore(store);
  }
}

export async function saveContactMessage(input: {
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
}): Promise<ContactMessage> {
  const now = new Date().toISOString();
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { data } = await admin
        .from("contact_messages")
        .insert({
          name: input.name,
          email: input.email,
          phone: input.phone || "",
          subject: input.subject || "",
          message: input.message,
        })
        .select()
        .single();
      return data as ContactMessage;
    }
  }
  const store = readLocalStore();
  const msg: ContactMessage = {
    id: `msg-${crypto.randomUUID()}`,
    name: input.name,
    email: input.email,
    phone: input.phone || "",
    subject: input.subject || "",
    message: input.message,
    created_at: now,
  };
  store.contact_messages.unshift(msg);
  writeLocalStore(store);
  return msg;
}

export async function getNewsletterSubscribers(): Promise<NewsletterSubscriber[]> {
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { data } = await admin
        .from("newsletter_subscribers")
        .select("*")
        .order("consented_at", { ascending: false });
      return (data || []) as NewsletterSubscriber[];
    }
  }
  return [...readLocalStore().newsletter_subscribers].sort((a, b) =>
    b.consented_at.localeCompare(a.consented_at)
  );
}

export async function getContactMessages(): Promise<ContactMessage[]> {
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { data } = await admin
        .from("contact_messages")
        .select("*")
        .order("created_at", { ascending: false });
      return (data || []) as ContactMessage[];
    }
  }
  return [...readLocalStore().contact_messages].sort((a, b) =>
    b.created_at.localeCompare(a.created_at)
  );
}

export async function deleteContactMessage(id: string): Promise<boolean> {
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { error } = await admin.from("contact_messages").delete().eq("id", id);
      return !error;
    }
  }
  const store = readLocalStore();
  const prev = store.contact_messages.length;
  store.contact_messages = store.contact_messages.filter((m) => m.id !== id);
  if (store.contact_messages.length === prev) return false;
  writeLocalStore(store);
  return true;
}

// ============================================================================
// LOCAL USER ACCOUNTS & SAVED ADDRESSES (Fallback when Supabase is not set)
// ============================================================================
export async function registerLocalUser(input: {
  email: string;
  password: string;
  full_name: string;
  phone?: string;
}): Promise<UserProfile> {
  const store = readLocalStore();
  const normalized = input.email.trim().toLowerCase();
  if (store.users.some((u) => u.email === normalized)) {
    throw new Error("An account with this email already exists.");
  }
  const user: LocalUser = {
    id: `usr-${crypto.randomUUID()}`,
    email: normalized,
    full_name: input.full_name.trim(),
    phone: input.phone?.trim() || "",
    role: "customer",
    created_at: new Date().toISOString(),
    password_hash: hashPassword(input.password),
  };
  store.users.push(user);
  writeLocalStore(store);
  const { password_hash: _, ...safe } = user;
  return safe;
}

export async function authenticateLocalUser(
  email: string,
  password: string
): Promise<UserProfile | null> {
  const normalized = email.trim().toLowerCase();

  // Optional admin bootstrap credentials from environment variables
  const envAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const envAdminPass = process.env.ADMIN_PASSWORD;
  if (envAdminEmail && envAdminPass && normalized === envAdminEmail) {
    const a = Buffer.from(password);
    const b = Buffer.from(envAdminPass);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return {
        id: "admin-env",
        email: envAdminEmail,
        full_name: "BRINZAA Administrator",
        phone: "",
        role: "admin",
        created_at: new Date().toISOString(),
      };
    }
    return null;
  }

  const store = readLocalStore();
  const user = store.users.find((u) => u.email === normalized);
  if (!user) return null;
  if (!verifyPassword(password, user.password_hash)) return null;
  const { password_hash: _, ...safe } = user;
  return safe;
}

export async function getSavedAddresses(userId: string): Promise<SavedAddress[]> {
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { data } = await admin
        .from("saved_addresses")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      return (data || []) as SavedAddress[];
    }
  }
  return readLocalStore().saved_addresses.filter((a) => a.user_id === userId);
}

export async function addSavedAddress(
  userId: string,
  input: Omit<SavedAddress, "id" | "user_id">
): Promise<SavedAddress> {
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { data, error } = await admin
        .from("saved_addresses")
        .insert({ user_id: userId, ...input })
        .select()
        .single();
      if (error || !data) throw new Error(error?.message || "Failed to save address");
      return data as SavedAddress;
    }
  }
  const store = readLocalStore();
  const addr: SavedAddress = {
    id: `addr-${crypto.randomUUID()}`,
    user_id: userId,
    ...input,
  };
  store.saved_addresses.unshift(addr);
  writeLocalStore(store);
  return addr;
}

export async function deleteSavedAddress(
  userId: string,
  addressId: string
): Promise<boolean> {
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { error } = await admin
        .from("saved_addresses")
        .delete()
        .eq("id", addressId)
        .eq("user_id", userId);
      return !error;
    }
  }
  const store = readLocalStore();
  const prev = store.saved_addresses.length;
  store.saved_addresses = store.saved_addresses.filter(
    (a) => !(a.id === addressId && a.user_id === userId)
  );
  if (store.saved_addresses.length === prev) return false;
  writeLocalStore(store);
  return true;
}

// ============================================================================
// ADMIN CUSTOMERS OVERVIEW
// ============================================================================
export async function getCustomersSummary(): Promise<
  {
    name: string;
    phone: string;
    email: string;
    city: string;
    order_count: number;
    total_spent_pkr: number;
    last_order_at: string;
  }[]
> {
  const orders = await getOrders();
  const map = new Map<
    string,
    {
      name: string;
      phone: string;
      email: string;
      city: string;
      order_count: number;
      total_spent_pkr: number;
      last_order_at: string;
    }
  >();

  for (const o of orders) {
    const key = normalizePakistanPhone(o.customer_phone) || o.customer_email || o.id;
    const existing = map.get(key);
    if (existing) {
      existing.order_count += 1;
      if (o.order_status !== "cancelled") {
        existing.total_spent_pkr += o.total_pkr;
      }
      if (o.created_at > existing.last_order_at) {
        existing.last_order_at = o.created_at;
      }
    } else {
      map.set(key, {
        name: o.customer_name,
        phone: o.customer_phone,
        email: o.customer_email,
        city: o.city,
        order_count: 1,
        total_spent_pkr: o.order_status === "cancelled" ? 0 : o.total_pkr,
        last_order_at: o.created_at,
      });
    }
  }

  return Array.from(map.values()).sort((a, b) =>
    b.last_order_at.localeCompare(a.last_order_at)
  );
}
