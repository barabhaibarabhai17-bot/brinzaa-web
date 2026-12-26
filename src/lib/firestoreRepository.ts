import type {
  Category,
  ContactMessage,
  FaqItem,
  NewsletterSubscriber,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  Review,
  ReviewStatus,
  SavedAddress,
  SiteSettings,
} from "@/types";
import { randomTokenBase64Url } from "./cryptoWeb";
import type { ServerAuthUser } from "./firebaseAuthServer";
import {
  commitWrites,
  createDocument,
  deleteDocument,
  FirestoreServiceError,
  getDocument,
  hasServiceAccountConfigured,
  isValidFirestoreDocId,
  listDocuments,
  patchDocument,
  runQuery,
  setDocument,
  type AtomicWrite,
  type FirestoreAuthOptions,
} from "./firestoreRest";
import {
  categoryDocSchema,
  contactMessageDocSchema,
  createOrderInputSchema,
  faqDocSchema,
  orderDocSchema,
  orderTrackingDocSchema,
  orderUpdatePatchSchema,
  productDocSchema,
  reviewDocSchema,
  savedAddressDocSchema,
  siteSettingsDocSchema,
  subscriberDocSchema,
} from "./firestoreSchemas";
import { generateOrderNumber, makeTrackingKey, slugify } from "./format";
import { SEED_SETTINGS } from "./seed";

/**
 * Centralized Firebase Firestore repository layer (Cloudflare Workers compatible).
 * Single reusable service for all collections in the existing named database.
 *
 * Safeguards:
 * - Defense-in-depth authorization (`assertAdmin`, `assertOwnerOrAdmin`).
 * - Zod validation synchronized verbatim with `firebase-blueprint.json` & `firestore.rules`.
 * - Non-destructive creates (`currentDocument.exists=false`).
 * - Server-side price, shipping, and stock recomputation with atomic `:commit`.
 * - Zero Node.js APIs, zero local JSON or Supabase fallbacks.
 */

export interface OrderTrackingSummary {
  order_id: string;
  order_number: string;
  order_status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  payment_reference: string;
  city: string;
  province: string;
  subtotal_pkr: number;
  shipping_pkr: number;
  total_pkr: number;
  tracking_note: string;
  items: OrderItem[];
  created_at: string;
}

export interface CustomerSummary {
  key: string;
  user_id: string | null;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  city: string;
  province: string;
  order_count: number;
  total_spent_pkr: number;
  last_order_at: string;
}

function assertAdmin(actor: ServerAuthUser | null | undefined, path: string): ServerAuthUser {
  if (!actor) {
    throw new FirestoreServiceError(
      "AUTH_FAILED",
      "Authentication required.",
      401,
      path
    );
  }
  if (actor.role !== "admin") {
    throw new FirestoreServiceError(
      "PERMISSION_DENIED",
      "Admin permissions required.",
      403,
      path
    );
  }
  return actor;
}

function assertOwnerOrAdmin(
  actor: ServerAuthUser | null | undefined,
  ownerUid: string,
  path: string
): ServerAuthUser {
  if (!actor) {
    throw new FirestoreServiceError(
      "AUTH_FAILED",
      "Authentication required.",
      401,
      path
    );
  }
  if (actor.role !== "admin" && actor.uid !== ownerUid) {
    throw new FirestoreServiceError(
      "PERMISSION_DENIED",
      "You do not have permission to access this resource.",
      403,
      path
    );
  }
  return actor;
}

function assertValidId(id: string, collectionPath: string): string {
  if (!isValidFirestoreDocId(id)) {
    throw new FirestoreServiceError(
      "VALIDATION_ERROR",
      `Invalid document ID for ${collectionPath}.`,
      400,
      `${collectionPath}/${id}`
    );
  }
  return id;
}

function makeSafeId(prefix: string): string {
  const token = randomTokenBase64Url(9).replace(/[^a-zA-Z0-9]/g, "").slice(0, 12);
  return `${prefix}-${Date.now()}-${token}`.slice(0, 128);
}

function actorAuth(
  actor: ServerAuthUser | null | undefined
): FirestoreAuthOptions | undefined {
  return actor?.idToken ? { userIdToken: actor.idToken } : undefined;
}

// ============================================================================
// SITE SETTINGS (`settings/store`)
// ============================================================================

export async function getSiteSettings(): Promise<SiteSettings | null> {
  const doc = await getDocument<Partial<SiteSettings>>("settings", "store", {
    allowPublicRead: true,
  });
  if (!doc) return null;
  return {
    ...SEED_SETTINGS,
    ...doc.data,
  };
}

/**
 * Returns live Firestore settings when present, or read-only default copy if
 * `settings/store` has not been created yet (never writes to Firestore).
 */
export async function getSiteSettingsWithFallback(): Promise<SiteSettings> {
  const live = await getSiteSettings();
  return live ?? { ...SEED_SETTINGS };
}

export async function updateSiteSettings(
  actor: ServerAuthUser | null,
  patch: Partial<SiteSettings>
): Promise<SiteSettings> {
  assertAdmin(actor, "settings/store");
  const current = (await getSiteSettings()) ?? { ...SEED_SETTINGS };
  const merged = siteSettingsDocSchema.parse({
    ...current,
    ...patch,
    updated_at: new Date().toISOString(),
  });
  await setDocument<SiteSettings>(
    "settings",
    "store",
    merged,
    undefined,
    actorAuth(actor)
  );
  return merged;
}

// ============================================================================
// CATEGORIES (`categories`)
// ============================================================================

export async function listCategories(
  options: { includeInactive?: boolean; limit?: number } = {}
): Promise<Category[]> {
  const maxDocs = Math.min(Math.max(options.limit ?? 50, 1), 100);
  const docs = await runQuery<Omit<Category, "id">>(
    "categories",
    {
      orderBy: [{ field: "sort_order", direction: "ASCENDING" }],
      limit: maxDocs,
    },
    { allowPublicRead: true }
  );
  const categories = docs.map((d) => ({ id: d.id, ...d.data }));
  return options.includeInactive
    ? categories
    : categories.filter((c) => c.is_active);
}

export async function getCategoryById(id: string): Promise<Category | null> {
  assertValidId(id, "categories");
  const doc = await getDocument<Omit<Category, "id">>("categories", id, {
    allowPublicRead: true,
  });
  return doc ? { id: doc.id, ...doc.data } : null;
}

export async function saveCategory(
  actor: ServerAuthUser | null,
  category: Category
): Promise<Category> {
  assertAdmin(actor, `categories/${category.id}`);
  const id = assertValidId(category.id, "categories");
  const validated = categoryDocSchema.parse({
    name: category.name,
    slug: category.slug || slugify(category.name),
    description: category.description || "",
    is_active: Boolean(category.is_active),
    sort_order: Number(category.sort_order),
  });
  await setDocument("categories", id, validated, undefined, actorAuth(actor));
  return { id, ...validated };
}

export async function deleteCategory(
  actor: ServerAuthUser | null,
  id: string
): Promise<void> {
  assertAdmin(actor, `categories/${id}`);
  assertValidId(id, "categories");
  await deleteDocument("categories", id, undefined, actorAuth(actor));
}

// ============================================================================
// PRODUCTS (`products`)
// ============================================================================

function mapProductDoc(id: string, data: Omit<Product, "id">): Product {
  return {
    approved_review_count: 0,
    average_rating: null,
    ...data,
    id,
    variants: Array.isArray(data.variants) ? data.variants : [],
    images: Array.isArray(data.images) ? data.images : [],
    verified_features: Array.isArray(data.verified_features)
      ? data.verified_features
      : [],
  };
}

export async function listProducts(
  options: {
    includeInactive?: boolean;
    categorySlug?: string;
    featuredOnly?: boolean;
    limit?: number;
  } = {}
): Promise<Product[]> {
  const maxDocs = Math.min(Math.max(options.limit ?? 100, 1), 200);
  const docs = await runQuery<Omit<Product, "id">>(
    "products",
    { limit: maxDocs },
    { allowPublicRead: true }
  );

  let products = docs.map((d) => mapProductDoc(d.id, d.data));
  if (!options.includeInactive) {
    products = products.filter((p) => p.is_active);
  }
  if (options.categorySlug) {
    products = products.filter((p) => p.category_slug === options.categorySlug);
  }
  if (options.featuredOnly) {
    products = products.filter((p) => p.is_featured);
  }
  return products.sort((a, b) => a.name.localeCompare(b.name));
}

export async function getProductById(id: string): Promise<Product | null> {
  assertValidId(id, "products");
  const doc = await getDocument<Omit<Product, "id">>("products", id, {
    allowPublicRead: true,
  });
  return doc ? mapProductDoc(doc.id, doc.data) : null;
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug || cleanSlug.length > 160) return null;
  const docs = await runQuery<Omit<Product, "id">>(
    "products",
    {
      filters: [{ field: "slug", op: "EQUAL", value: cleanSlug }],
      limit: 1,
    },
    { allowPublicRead: true }
  );
  return docs[0] ? mapProductDoc(docs[0].id, docs[0].data) : null;
}

export async function createProduct(
  actor: ServerAuthUser | null,
  input: Omit<Product, "created_at" | "updated_at"> & { id?: string }
): Promise<Product> {
  assertAdmin(actor, "products");
  const id = input.id
    ? assertValidId(input.id, "products")
    : makeSafeId("prod");
  const now = new Date().toISOString();

  const validated = productDocSchema.parse({
    category_id: input.category_id,
    category_name: input.category_name || "",
    category_slug: input.category_slug || "",
    name: input.name,
    slug: input.slug || slugify(input.name),
    short_description: input.short_description || "",
    description: input.description || "",
    verified_features: (input.verified_features || []).slice(0, 15),
    is_featured: Boolean(input.is_featured),
    is_active: Boolean(input.is_active),
    variants: (input.variants || []).slice(0, 20),
    images: (input.images || []).slice(0, 12),
    created_at: now,
    updated_at: now,
  });

  await createDocument("products", id, validated, actorAuth(actor));
  return mapProductDoc(id, validated);
}

export async function updateProduct(
  actor: ServerAuthUser | null,
  id: string,
  patch: Partial<Omit<Product, "id" | "created_at">>
): Promise<Product> {
  assertAdmin(actor, `products/${id}`);
  assertValidId(id, "products");
  const existing = await getProductById(id);
  if (!existing) {
    throw new FirestoreServiceError(
      "NOT_FOUND",
      "Product not found.",
      404,
      `products/${id}`
    );
  }

  const validated = productDocSchema.parse({
    category_id: patch.category_id ?? existing.category_id,
    category_name: patch.category_name ?? existing.category_name ?? "",
    category_slug: patch.category_slug ?? existing.category_slug ?? "",
    name: patch.name ?? existing.name,
    slug: patch.slug ?? existing.slug,
    short_description: patch.short_description ?? existing.short_description ?? "",
    description: patch.description ?? existing.description ?? "",
    verified_features: (
      patch.verified_features ?? existing.verified_features ?? []
    ).slice(0, 15),
    is_featured:
      patch.is_featured !== undefined
        ? Boolean(patch.is_featured)
        : existing.is_featured,
    is_active:
      patch.is_active !== undefined
        ? Boolean(patch.is_active)
        : existing.is_active,
    variants: (patch.variants ?? existing.variants ?? []).slice(0, 20),
    images: (patch.images ?? existing.images ?? []).slice(0, 12),
    created_at: existing.created_at,
    updated_at: new Date().toISOString(),
  });

  await setDocument("products", id, validated, undefined, actorAuth(actor));
  return mapProductDoc(id, validated);
}

export async function deleteProduct(
  actor: ServerAuthUser | null,
  id: string
): Promise<void> {
  assertAdmin(actor, `products/${id}`);
  assertValidId(id, "products");
  await deleteDocument("products", id, undefined, actorAuth(actor));
}

// ============================================================================
// FAQS (`faqs`)
// ============================================================================

export async function listFaqs(
  options: { includeInactive?: boolean; limit?: number } = {}
): Promise<FaqItem[]> {
  const maxDocs = Math.min(Math.max(options.limit ?? 50, 1), 100);
  const docs = await runQuery<Omit<FaqItem, "id">>(
    "faqs",
    {
      orderBy: [{ field: "sort_order", direction: "ASCENDING" }],
      limit: maxDocs,
    },
    { allowPublicRead: true }
  );
  const faqs = docs.map((d) => ({ id: d.id, ...d.data }));
  return options.includeInactive ? faqs : faqs.filter((f) => f.is_active);
}

export async function saveFaq(
  actor: ServerAuthUser | null,
  faq: Omit<FaqItem, "id"> & { id?: string }
): Promise<FaqItem> {
  assertAdmin(actor, "faqs");
  const id = faq.id ? assertValidId(faq.id, "faqs") : makeSafeId("faq");
  const validated = faqDocSchema.parse({
    question: faq.question,
    answer: faq.answer,
    sort_order: Number(faq.sort_order),
    is_active: Boolean(faq.is_active),
  });
  await setDocument("faqs", id, validated, undefined, actorAuth(actor));
  return { id, ...validated };
}

export async function deleteFaq(
  actor: ServerAuthUser | null,
  id: string
): Promise<void> {
  assertAdmin(actor, `faqs/${id}`);
  assertValidId(id, "faqs");
  await deleteDocument("faqs", id, undefined, actorAuth(actor));
}

// ============================================================================
// REVIEWS (`reviews`)
// ============================================================================

export async function listApprovedReviews(
  productId?: string,
  limit = 50
): Promise<Review[]> {
  const filters = [{ field: "status", op: "EQUAL" as const, value: "approved" }];
  if (productId) {
    assertValidId(productId, "products");
    filters.push({ field: "product_id", op: "EQUAL", value: productId });
  }
  const docs = await runQuery<Omit<Review, "id">>(
    "reviews",
    {
      filters,
      limit: Math.min(Math.max(limit, 1), 150),
    },
    { allowPublicRead: true }
  );
  return docs
    .map((d) => ({ id: d.id, ...d.data }))
    .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
}

export async function listAllReviews(
  actor: ServerAuthUser | null,
  limit = 150
): Promise<Review[]> {
  assertAdmin(actor, "reviews");
  const docs = await runQuery<Omit<Review, "id">>(
    "reviews",
    {
      orderBy: [{ field: "created_at", direction: "DESCENDING" }],
      limit: Math.min(Math.max(limit, 1), 200),
    },
    actorAuth(actor)
  );
  return docs.map((d) => ({ id: d.id, ...d.data }));
}

export async function createPendingReview(input: {
  product_id: string;
  author_name: string;
  city?: string;
  rating: number;
  title?: string;
  comment: string;
}): Promise<Review> {
  assertValidId(input.product_id, "products");
  const id = makeSafeId("rev");
  const validated = reviewDocSchema.parse({
    product_id: input.product_id,
    author_name: input.author_name.trim(),
    city: (input.city || "").trim(),
    rating: Number(input.rating),
    title: (input.title || "").trim(),
    comment: input.comment.trim(),
    // Always enforce moderation queue regardless of caller input.
    status: "pending",
    created_at: new Date().toISOString(),
  });
  await createDocument("reviews", id, validated, { allowPublicCreate: true });
  return { id, ...validated };
}

export async function updateReviewStatus(
  actor: ServerAuthUser | null,
  reviewId: string,
  status: ReviewStatus
): Promise<void> {
  assertAdmin(actor, `reviews/${reviewId}`);
  assertValidId(reviewId, "reviews");
  const parsed = reviewDocSchema.shape.status.parse(status);
  await patchDocument(
    "reviews",
    reviewId,
    { status: parsed },
    { exists: true },
    actorAuth(actor)
  );
}

export async function deleteReview(
  actor: ServerAuthUser | null,
  reviewId: string
): Promise<void> {
  assertAdmin(actor, `reviews/${reviewId}`);
  assertValidId(reviewId, "reviews");
  await deleteDocument("reviews", reviewId, undefined, actorAuth(actor));
}

// ============================================================================
// ORDERS (`orders`) & TRACKING PROJECTION (`order_tracking`)
// ============================================================================

/**
 * Creates a customer order atomically using live Firestore product pricing,
 * shipping settings, and stock counts. Retries on concurrent stock conflicts.
 * Supports `cod`, `jazzcash`, `easypaisa`, `bank_transfer`, and `online`.
 */
const MAX_UNITS_PER_ORDER = 25;

export async function createOrderAtomic(
  rawInput: unknown,
  actor?: ServerAuthUser | null
): Promise<Order> {
  const input = createOrderInputSchema.parse(rawInput);

  // Aggregate duplicate (product_id, variant_id) lines before stock & total checks
  const aggregatedMap = new Map<
    string,
    { product_id: string; variant_id: string; quantity: number }
  >();
  let totalRequestedUnits = 0;
  for (const item of input.items) {
    totalRequestedUnits += item.quantity;
    if (totalRequestedUnits > MAX_UNITS_PER_ORDER) {
      throw new FirestoreServiceError(
        "VALIDATION_ERROR",
        `Maximum ${MAX_UNITS_PER_ORDER} total units per online order. Contact us for bulk orders.`,
        400,
        "orders"
      );
    }
    const key = `${item.product_id}::${item.variant_id}`;
    const prev = aggregatedMap.get(key);
    if (prev) {
      prev.quantity += item.quantity;
      if (prev.quantity > 10) {
        throw new FirestoreServiceError(
          "VALIDATION_ERROR",
          "Maximum 10 units per pack size in a single order.",
          400,
          "orders"
        );
      }
    } else {
      aggregatedMap.set(key, {
        product_id: item.product_id,
        variant_id: item.variant_id,
        quantity: item.quantity,
      });
    }
  }
  const normalizedItems = Array.from(aggregatedMap.values());

  const canDeductProductStock =
    hasServiceAccountConfigured() || actor?.role === "admin";
  const maxAttempts = canDeductProductStock ? 3 : 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const settings = await getSiteSettingsWithFallback();
    const uniqueProductIds = Array.from(
      new Set(normalizedItems.map((item) => item.product_id))
    );

    const productDocs = await Promise.all(
      uniqueProductIds.map((pid) =>
        getDocument<Omit<Product, "id">>("products", pid, {
          allowPublicRead: true,
        })
      )
    );
    const productMap = new Map<
      string,
      { id: string; data: Omit<Product, "id">; updateTime?: string }
    >();
    for (const doc of productDocs) {
      if (doc) productMap.set(doc.id, doc);
    }

    const orderId = makeSafeId("ord");
    const orderNumber = generateOrderNumber();
    const now = new Date().toISOString();
    const trackingKey = makeTrackingKey(orderNumber, input.customer_phone);

    const orderItems: OrderItem[] = [];
    const updatedProducts = new Map<
      string,
      { data: Omit<Product, "id">; updateTime?: string; dirty: boolean }
    >();

    for (const [id, entry] of productMap.entries()) {
      updatedProducts.set(id, {
        data: {
          ...entry.data,
          variants: entry.data.variants.map((v) => ({ ...v })),
        },
        updateTime: entry.updateTime,
        dirty: false,
      });
    }

    let subtotal = 0;

    for (let i = 0; i < normalizedItems.length; i++) {
      const requested = normalizedItems[i];
      const productEntry = updatedProducts.get(requested.product_id);
      if (!productEntry || !productEntry.data.is_active) {
        throw new FirestoreServiceError(
          "VALIDATION_ERROR",
          "One or more selected products are no longer available.",
          400,
          `products/${requested.product_id}`
        );
      }

      const variantIndex = productEntry.data.variants.findIndex(
        (v) => v.id === requested.variant_id && v.is_active
      );
      if (variantIndex === -1) {
        throw new FirestoreServiceError(
          "VALIDATION_ERROR",
          `Selected pack size is unavailable for ${productEntry.data.name}.`,
          400,
          `products/${requested.product_id}`
        );
      }

      const variant = productEntry.data.variants[variantIndex];
      if (variant.stock_quantity < requested.quantity) {
        throw new FirestoreServiceError(
          "VALIDATION_ERROR",
          `Insufficient stock for ${productEntry.data.name} (${variant.label}).`,
          409,
          `products/${requested.product_id}`
        );
      }

      if (canDeductProductStock) {
        variant.stock_quantity -= requested.quantity;
        productEntry.dirty = true;
      }

      const unitPrice = Number(variant.price_pkr);
      const lineTotal = unitPrice * requested.quantity;
      subtotal += lineTotal;

      orderItems.push({
        id: `item-${i + 1}-${randomTokenBase64Url(4).replace(/[^a-zA-Z0-9]/g, "")}`,
        order_id: orderId,
        product_id: requested.product_id,
        variant_id: variant.id,
        product_name: productEntry.data.name,
        variant_label: variant.label,
        sku: variant.sku,
        unit_price_pkr: unitPrice,
        quantity: requested.quantity,
        line_total_pkr: lineTotal,
      });
    }

    const shippingFee =
      subtotal >= settings.free_shipping_threshold_pkr
        ? 0
        : Number(settings.shipping_fee_pkr);
    const total = subtotal + shippingFee;

    const orderDoc = orderDocSchema.parse({
      order_number: orderNumber,
      user_id: actor?.uid || "",
      customer_name: input.customer_name,
      customer_phone: input.customer_phone,
      customer_email: input.customer_email || actor?.email || "",
      province: input.province,
      city: input.city,
      address_line: input.address_line,
      postal_code: input.postal_code,
      order_notes: input.order_notes,
      payment_method: input.payment_method,
      payment_status: "pending",
      payment_reference: input.payment_reference,
      order_status: "pending",
      subtotal_pkr: subtotal,
      shipping_pkr: shippingFee,
      total_pkr: total,
      tracking_note: "",
      items: orderItems,
      created_at: now,
      updated_at: now,
    });

    const trackingDoc = orderTrackingDocSchema.parse({
      order_id: orderId,
      order_number: orderNumber,
      order_status: "pending",
      payment_method: input.payment_method,
      payment_status: "pending",
      payment_reference: input.payment_reference,
      city: input.city,
      province: input.province,
      subtotal_pkr: subtotal,
      shipping_pkr: shippingFee,
      total_pkr: total,
      tracking_note: "",
      items: orderItems,
      created_at: now,
    });

    const writes: AtomicWrite[] = [
      {
        type: "set",
        collection: "orders",
        id: orderId,
        data: orderDoc,
        precondition: { exists: false },
      },
      {
        type: "set",
        collection: "order_tracking",
        id: trackingKey,
        data: trackingDoc,
        precondition: { exists: false },
      },
    ];

    if (canDeductProductStock) {
      for (const [pid, entry] of updatedProducts.entries()) {
        if (!entry.dirty) continue;
        writes.push({
          type: "patch",
          collection: "products",
          id: pid,
          data: { variants: entry.data.variants, updated_at: now },
          precondition: entry.updateTime
            ? { updateTime: entry.updateTime }
            : { exists: true },
        });
      }
    }

    const commitOptions: FirestoreAuthOptions = actor?.idToken
      ? { userIdToken: actor.idToken }
      : { allowPublicCreate: true };

    try {
      await commitWrites(writes, commitOptions);
      return {
        ...orderDoc,
        id: orderId,
        user_id: orderDoc.user_id || null,
      };
    } catch (err) {
      if (
        err instanceof FirestoreServiceError &&
        err.code === "CONFLICT" &&
        attempt < maxAttempts
      ) {
        continue;
      }
      throw err;
    }
  }

  throw new FirestoreServiceError(
    "CONFLICT",
    "Stock changed while placing your order. Please try again.",
    409,
    "orders"
  );
}

export async function getOrderById(
  actor: ServerAuthUser | null,
  orderId: string
): Promise<Order | null> {
  if (!actor) {
    throw new FirestoreServiceError(
      "AUTH_FAILED",
      "Authentication required.",
      401,
      `orders/${orderId}`
    );
  }
  assertValidId(orderId, "orders");
  const doc = await getDocument<Omit<Order, "id">>(
    "orders",
    orderId,
    actorAuth(actor)
  );
  if (!doc) return null;
  assertOwnerOrAdmin(actor, doc.data.user_id || "", `orders/${orderId}`);
  return { id: doc.id, ...doc.data, user_id: doc.data.user_id || null };
}

export async function getOrderByNumber(
  actor: ServerAuthUser | null,
  orderNumber: string
): Promise<Order | null> {
  if (!actor) {
    throw new FirestoreServiceError(
      "AUTH_FAILED",
      "Authentication required.",
      401,
      "orders"
    );
  }
  const cleanNumber = orderNumber.trim().toUpperCase();
  const docs = await runQuery<Omit<Order, "id">>(
    "orders",
    {
      filters: [{ field: "order_number", op: "EQUAL", value: cleanNumber }],
      limit: 1,
    },
    actorAuth(actor)
  );
  if (!docs[0]) return null;
  assertOwnerOrAdmin(actor, docs[0].data.user_id || "", `orders/${docs[0].id}`);
  return {
    id: docs[0].id,
    ...docs[0].data,
    user_id: docs[0].data.user_id || null,
  };
}

export async function listOrders(
  actor: ServerAuthUser | null,
  limit = 150
): Promise<Order[]> {
  assertAdmin(actor, "orders");
  const docs = await runQuery<Omit<Order, "id">>(
    "orders",
    {
      orderBy: [{ field: "created_at", direction: "DESCENDING" }],
      limit: Math.min(Math.max(limit, 1), 250),
    },
    actorAuth(actor)
  );
  return docs.map((d) => ({
    id: d.id,
    ...d.data,
    user_id: d.data.user_id || null,
  }));
}

export async function listOrdersForUser(
  actor: ServerAuthUser | null,
  limit = 100
): Promise<Order[]> {
  if (!actor) {
    throw new FirestoreServiceError(
      "AUTH_FAILED",
      "Authentication required.",
      401,
      "orders"
    );
  }
  const docs = await runQuery<Omit<Order, "id">>(
    "orders",
    {
      filters: [{ field: "user_id", op: "EQUAL", value: actor.uid }],
      limit: Math.min(Math.max(limit, 1), 150),
    },
    actorAuth(actor)
  );
  return docs
    .map((d) => ({ id: d.id, ...d.data, user_id: d.data.user_id || null }))
    .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
}

/**
 * Updates order status/payment fields atomically across both `orders` and
 * `order_tracking`. When running without a service account, deducts product
 * stock atomically when an admin transitions `pending` -> `confirmed`.
 */
export async function updateOrderAtomic(
  actor: ServerAuthUser | null,
  orderId: string,
  rawPatch: {
    order_status?: OrderStatus;
    payment_status?: PaymentStatus;
    payment_reference?: string;
    tracking_note?: string;
  }
): Promise<Order> {
  assertAdmin(actor, `orders/${orderId}`);
  assertValidId(orderId, "orders");
  const patch = orderUpdatePatchSchema.parse(rawPatch);
  const authOpts = actorAuth(actor);

  const existing = await getDocument<Omit<Order, "id">>(
    "orders",
    orderId,
    authOpts
  );
  if (!existing) {
    throw new FirestoreServiceError(
      "NOT_FOUND",
      "Order not found.",
      404,
      `orders/${orderId}`
    );
  }

  const nextStatus = patch.order_status ?? existing.data.order_status;
  const nextPayStatus = patch.payment_status ?? existing.data.payment_status;
  const nextRef =
    patch.payment_reference ?? existing.data.payment_reference ?? "";
  const nextNote = patch.tracking_note ?? existing.data.tracking_note ?? "";
  const updatedAt = new Date().toISOString();
  const trackingKey = makeTrackingKey(
    existing.data.order_number,
    existing.data.customer_phone
  );

  const writes: AtomicWrite[] = [
    {
      type: "patch",
      collection: "orders",
      id: orderId,
      data: {
        order_status: nextStatus,
        payment_status: nextPayStatus,
        payment_reference: nextRef,
        tracking_note: nextNote,
        updated_at: updatedAt,
      },
      precondition: existing.updateTime
        ? { updateTime: existing.updateTime }
        : { exists: true },
    },
    {
      type: "patch",
      collection: "order_tracking",
      id: trackingKey,
      data: {
        order_status: nextStatus,
        payment_status: nextPayStatus,
        payment_reference: nextRef,
        tracking_note: nextNote,
      },
      precondition: { exists: true },
    },
  ];

  // Without a service account, guest orders cannot update `products`.
  // Deduct stock atomically when admin confirms a pending order.
  if (
    !hasServiceAccountConfigured() &&
    existing.data.order_status === "pending" &&
    nextStatus === "confirmed" &&
    Array.isArray(existing.data.items) &&
    existing.data.items.length > 0
  ) {
    const productIds = Array.from(
      new Set(
        existing.data.items
          .map((item) => item.product_id)
          .filter((pid): pid is string => Boolean(pid))
      )
    );
    const productDocs = await Promise.all(
      productIds.map((pid) =>
        getDocument<Omit<Product, "id">>("products", pid, authOpts)
      )
    );
    const prodMap = new Map(
      productDocs.filter((d): d is NonNullable<typeof d> => Boolean(d)).map((d) => [d.id, d])
    );

    const dirtyIds = new Set<string>();
    const clonedVariants = new Map<string, Product["variants"]>();
    for (const item of existing.data.items) {
      if (!item.product_id || !item.variant_id) continue;
      const prodDoc = prodMap.get(item.product_id);
      if (!prodDoc) continue;
      const variants =
        clonedVariants.get(item.product_id) ||
        prodDoc.data.variants.map((v) => ({ ...v }));
      const idx = variants.findIndex((v) => v.id === item.variant_id);
      if (idx === -1) continue;
      if (variants[idx].stock_quantity < item.quantity) {
        throw new FirestoreServiceError(
          "CONFLICT",
          `Insufficient stock to confirm ${item.product_name} (${item.variant_label}).`,
          409,
          `products/${item.product_id}`
        );
      }
      variants[idx].stock_quantity -= item.quantity;
      clonedVariants.set(item.product_id, variants);
      dirtyIds.add(item.product_id);
    }

    for (const pid of dirtyIds) {
      const prodDoc = prodMap.get(pid);
      const variants = clonedVariants.get(pid);
      if (!prodDoc || !variants) continue;
      writes.push({
        type: "patch",
        collection: "products",
        id: pid,
        data: { variants, updated_at: updatedAt },
        precondition: prodDoc.updateTime
          ? { updateTime: prodDoc.updateTime }
          : { exists: true },
      });
    }
  }

  await commitWrites(writes, authOpts);

  return {
    ...existing.data,
    id: orderId,
    user_id: existing.data.user_id || null,
    order_status: nextStatus,
    payment_status: nextPayStatus,
    payment_reference: nextRef,
    tracking_note: nextNote,
    updated_at: updatedAt,
  };
}

/**
 * Public non-PII tracking lookup keyed by capability token `orderNumber_normalizedPhone`.
 */
export async function trackOrder(
  orderNumber: string,
  phone: string
): Promise<OrderTrackingSummary | null> {
  const key = makeTrackingKey(orderNumber, phone);
  if (!key || !key.includes("_") || !isValidFirestoreDocId(key)) {
    return null;
  }
  const doc = await getDocument<OrderTrackingSummary>("order_tracking", key, {
    allowPublicRead: true,
  });
  return doc ? doc.data : null;
}

/**
 * Loads a non-PII tracking summary by its precomputed capability key
 * (`orderNumber_normalizedPhone`), e.g. from a verified HMAC confirmation token.
 */
export async function getOrderTrackingByKey(
  trackingKey: string
): Promise<OrderTrackingSummary | null> {
  if (
    !trackingKey ||
    !trackingKey.includes("_") ||
    !isValidFirestoreDocId(trackingKey)
  ) {
    return null;
  }
  const doc = await getDocument<OrderTrackingSummary>(
    "order_tracking",
    trackingKey,
    { allowPublicRead: true }
  );
  return doc ? doc.data : null;
}

/**
 * Applies a payment status transition from a cryptographically verified gateway webhook.
 * Caller MUST verify the HMAC webhook signature before invoking this function.
 * Enforces idempotency so already-paid orders are not regressed.
 */
export async function applyVerifiedPaymentWebhookAtomic(
  orderNumber: string,
  status: "paid" | "failed" | "refunded",
  reference?: string
): Promise<Order | null> {
  const cleanNumber = orderNumber.trim().toUpperCase();
  const docs = await runQuery<Omit<Order, "id">>("orders", {
    filters: [{ field: "order_number", op: "EQUAL", value: cleanNumber }],
    limit: 1,
  });
  const existing = docs[0];
  if (!existing) return null;

  // Idempotency: ignore duplicate `paid` or late `failed` webhook after already paid
  if (
    existing.data.payment_status === "paid" &&
    (status === "paid" || status === "failed")
  ) {
    return {
      id: existing.id,
      ...existing.data,
      user_id: existing.data.user_id || null,
    };
  }

  const nextOrderStatus: OrderStatus =
    status === "paid" && existing.data.order_status === "pending"
      ? "confirmed"
      : existing.data.order_status;
  const nextRef = reference?.trim() || existing.data.payment_reference || "";
  const updatedAt = new Date().toISOString();
  const trackingKey = makeTrackingKey(
    existing.data.order_number,
    existing.data.customer_phone
  );

  const writes: AtomicWrite[] = [
    {
      type: "patch",
      collection: "orders",
      id: existing.id,
      data: {
        order_status: nextOrderStatus,
        payment_status: status,
        payment_reference: nextRef,
        updated_at: updatedAt,
      },
      precondition: existing.updateTime
        ? { updateTime: existing.updateTime }
        : { exists: true },
    },
    {
      type: "patch",
      collection: "order_tracking",
      id: trackingKey,
      data: {
        order_status: nextOrderStatus,
        payment_status: status,
        payment_reference: nextRef,
      },
      precondition: { exists: true },
    },
  ];

  await commitWrites(writes);

  return {
    ...existing.data,
    id: existing.id,
    user_id: existing.data.user_id || null,
    order_status: nextOrderStatus,
    payment_status: status,
    payment_reference: nextRef,
    updated_at: updatedAt,
  };
}

// ============================================================================
// NEWSLETTER (`newsletter_subscribers`) & CONTACT (`contact_messages`)
// ============================================================================

export async function subscribeNewsletter(
  email: string
): Promise<NewsletterSubscriber> {
  const normalizedEmail = email.trim().toLowerCase();
  const safeId = `sub-${normalizedEmail.replace(/[^a-z0-9]/g, "-").slice(0, 100)}`;
  const validated = subscriberDocSchema.parse({
    email: normalizedEmail,
    consented_at: new Date().toISOString(),
  });
  try {
    await createDocument("newsletter_subscribers", safeId, validated, {
      allowPublicCreate: true,
    });
  } catch (err) {
    // Treat duplicate email subscription idempotently (rules forbid overwrites)
    if (err instanceof FirestoreServiceError && err.code === "CONFLICT") {
      return { id: safeId, ...validated };
    }
    throw err;
  }
  return { id: safeId, ...validated };
}

export async function listNewsletterSubscribers(
  actor: ServerAuthUser | null,
  limit = 200
): Promise<NewsletterSubscriber[]> {
  assertAdmin(actor, "newsletter_subscribers");
  const docs = await runQuery<Omit<NewsletterSubscriber, "id">>(
    "newsletter_subscribers",
    {
      orderBy: [{ field: "consented_at", direction: "DESCENDING" }],
      limit: Math.min(Math.max(limit, 1), 300),
    },
    actorAuth(actor)
  );
  return docs.map((d) => ({ id: d.id, ...d.data }));
}

export async function createContactMessage(input: {
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
}): Promise<ContactMessage> {
  const id = makeSafeId("msg");
  const validated = contactMessageDocSchema.parse({
    name: input.name,
    email: input.email,
    phone: input.phone || "",
    subject: input.subject || "",
    message: input.message,
    created_at: new Date().toISOString(),
  });
  await createDocument("contact_messages", id, validated, {
    allowPublicCreate: true,
  });
  return { id, ...validated };
}

export async function listContactMessages(
  actor: ServerAuthUser | null,
  limit = 150
): Promise<ContactMessage[]> {
  assertAdmin(actor, "contact_messages");
  const docs = await runQuery<Omit<ContactMessage, "id">>(
    "contact_messages",
    {
      orderBy: [{ field: "created_at", direction: "DESCENDING" }],
      limit: Math.min(Math.max(limit, 1), 250),
    },
    actorAuth(actor)
  );
  return docs.map((d) => ({ id: d.id, ...d.data }));
}

export async function deleteContactMessage(
  actor: ServerAuthUser | null,
  messageId: string
): Promise<void> {
  assertAdmin(actor, `contact_messages/${messageId}`);
  assertValidId(messageId, "contact_messages");
  await deleteDocument(
    "contact_messages",
    messageId,
    undefined,
    actorAuth(actor)
  );
}

// ============================================================================
// CUSTOMER SAVED ADDRESSES (`users/{uid}/addresses`)
// ============================================================================

export async function listUserAddresses(
  actor: ServerAuthUser | null,
  targetUid: string
): Promise<SavedAddress[]> {
  assertValidId(targetUid, "users");
  assertOwnerOrAdmin(actor, targetUid, `users/${targetUid}/addresses`);
  const { docs } = await listDocuments<Omit<SavedAddress, "id">>(
    `users/${targetUid}/addresses`,
    { pageSize: 30 },
    actorAuth(actor)
  );
  return docs.map((d) => ({ id: d.id, ...d.data }));
}

export async function addUserAddress(
  actor: ServerAuthUser | null,
  targetUid: string,
  addr: Omit<SavedAddress, "id" | "user_id">
): Promise<SavedAddress> {
  assertValidId(targetUid, "users");
  assertOwnerOrAdmin(actor, targetUid, `users/${targetUid}/addresses`);
  const id = makeSafeId("addr");
  const validated = savedAddressDocSchema.parse({
    user_id: targetUid,
    label: addr.label,
    full_name: addr.full_name,
    phone: addr.phone,
    province: addr.province,
    city: addr.city,
    address_line: addr.address_line,
    postal_code: addr.postal_code || "",
    is_default: Boolean(addr.is_default),
  });
  await createDocument(
    `users/${targetUid}/addresses`,
    id,
    validated,
    actorAuth(actor)
  );
  return { id, ...validated };
}

export async function deleteUserAddress(
  actor: ServerAuthUser | null,
  targetUid: string,
  addressId: string
): Promise<void> {
  assertValidId(targetUid, "users");
  assertValidId(addressId, `users/${targetUid}/addresses`);
  assertOwnerOrAdmin(
    actor,
    targetUid,
    `users/${targetUid}/addresses/${addressId}`
  );
  await deleteDocument(
    `users/${targetUid}/addresses`,
    addressId,
    undefined,
    actorAuth(actor)
  );
}

// ============================================================================
// ADMIN REGISTRY & DERIVED CUSTOMER SUMMARY
// ============================================================================

export async function listAdmins(
  actor: ServerAuthUser | null
): Promise<Array<{ id: string; email?: string; created_at?: string }>> {
  assertAdmin(actor, "admins");
  const { docs } = await listDocuments<{ email?: string; created_at?: string }>(
    "admins",
    { pageSize: 50 },
    actorAuth(actor)
  );
  return docs.map((d) => ({ id: d.id, ...d.data }));
}

export async function listCustomersSummary(
  actor: ServerAuthUser | null,
  limit = 200
): Promise<CustomerSummary[]> {
  const orders = await listOrders(actor, limit);
  const byCustomer = new Map<string, CustomerSummary>();

  for (const order of orders) {
    const key = (
      order.user_id ||
      order.customer_phone ||
      order.customer_email ||
      order.id
    ).toLowerCase();
    const existing = byCustomer.get(key);
    if (!existing) {
      byCustomer.set(key, {
        key,
        user_id: order.user_id || null,
        customer_name: order.customer_name,
        customer_phone: order.customer_phone,
        customer_email: order.customer_email || "",
        city: order.city,
        province: order.province,
        order_count: 1,
        total_spent_pkr: Number(order.total_pkr || 0),
        last_order_at: order.created_at,
      });
    } else {
      existing.order_count += 1;
      existing.total_spent_pkr += Number(order.total_pkr || 0);
      if (order.created_at > existing.last_order_at) {
        existing.last_order_at = order.created_at;
      }
    }
  }

  return Array.from(byCustomer.values()).sort((a, b) =>
    b.last_order_at.localeCompare(a.last_order_at)
  );
}
