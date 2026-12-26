"use client";

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { auth, db } from "./firebase";
import { handleFirestoreError, OperationType } from "./firestoreErrors";
import { makeTrackingKey, slugify } from "./format";
import {
  SEED_CATEGORIES,
  SEED_FAQS,
  SEED_PRODUCTS,
  SEED_SETTINGS,
} from "./seed";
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
} from "@/types";

function sanitizeSettingsPayload(s: SiteSettings): Record<string, unknown> {
  return {
    announcement_text: s.announcement_text || "",
    announcement_enabled: Boolean(s.announcement_enabled),
    hero_headline: s.hero_headline || "A New Standard of Clean.",
    hero_subtext: s.hero_subtext || "",
    about_headline: s.about_headline || "",
    about_body: s.about_body || "",
    contact_email: s.contact_email || "support@brinzaa.pk",
    contact_phone: s.contact_phone || "",
    contact_address: s.contact_address || "",
    instagram_url: s.instagram_url || "",
    facebook_url: s.facebook_url || "",
    whatsapp_number: s.whatsapp_number || "",
    shipping_fee_pkr: Number(s.shipping_fee_pkr || 0),
    free_shipping_threshold_pkr: Number(s.free_shipping_threshold_pkr || 0),
    theme_preset: s.theme_preset || "signature-blue",
    jazzcash_enabled: Boolean(s.jazzcash_enabled),
    jazzcash_title: s.jazzcash_title || "",
    jazzcash_number: s.jazzcash_number || "",
    easypaisa_enabled: Boolean(s.easypaisa_enabled),
    easypaisa_title: s.easypaisa_title || "",
    easypaisa_number: s.easypaisa_number || "",
    bank_enabled: Boolean(s.bank_enabled),
    bank_name: s.bank_name || "",
    bank_title: s.bank_title || "",
    bank_account: s.bank_account || "",
    bank_iban: s.bank_iban || "",
    updated_at: new Date().toISOString(),
  };
}

function sanitizeProductPayload(p: Product): Record<string, unknown> {
  return {
    category_id: p.category_id,
    category_name: p.category_name || "Washing Powder",
    category_slug: p.category_slug || "washing-powder",
    name: p.name,
    slug: p.slug || slugify(p.name),
    short_description: p.short_description || "",
    description: p.description || "",
    verified_features: (p.verified_features || []).slice(0, 15),
    is_featured: Boolean(p.is_featured),
    is_active: Boolean(p.is_active),
    variants: (p.variants || []).slice(0, 20),
    images: (p.images || []).slice(0, 12),
    created_at: p.created_at || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

// ============================================================================
// PUBLIC READS (bounded limits)
// ============================================================================
export async function getPublicSettingsFS(): Promise<SiteSettings | null> {
  try {
    const snap = await getDoc(doc(db, "settings", "store"));
    if (!snap.exists()) return null;
    return {
      ...SEED_SETTINGS,
      ...(snap.data() as Partial<SiteSettings>),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, "settings/store");
  }
}

export async function getCategoriesFS(): Promise<Category[]> {
  try {
    const snap = await getDocs(
      query(collection(db, "categories"), orderBy("sort_order", "asc"), limit(50))
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Category, "id">),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "categories");
  }
}

export async function getProductsFS(): Promise<Product[]> {
  try {
    const snap = await getDocs(query(collection(db, "products"), limit(100)));
    return snap.docs.map((d) => ({
      id: d.id,
      approved_review_count: 0,
      average_rating: null,
      ...(d.data() as Omit<Product, "id">),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "products");
  }
}

export async function getFaqsFS(): Promise<FaqItem[]> {
  try {
    const snap = await getDocs(
      query(collection(db, "faqs"), orderBy("sort_order", "asc"), limit(50))
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<FaqItem, "id">),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "faqs");
  }
}

export async function getApprovedReviewsFS(productId: string): Promise<Review[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, "reviews"),
        where("status", "==", "approved"),
        where("product_id", "==", productId),
        limit(50)
      )
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Review, "id">),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "reviews");
  }
}

// ============================================================================
// PUBLIC SUBMISSIONS (atomic order + tracking projection)
// ============================================================================
export async function createOrderFS(order: Order): Promise<void> {
  const orderId = order.id;
  const trackingKey = makeTrackingKey(order.order_number, order.customer_phone);
  const safeUid = auth.currentUser?.uid || "";

  const orderDoc = {
    order_number: order.order_number,
    user_id: safeUid,
    customer_name: order.customer_name,
    customer_phone: order.customer_phone,
    customer_email: order.customer_email || "",
    province: order.province,
    city: order.city,
    address_line: order.address_line,
    postal_code: order.postal_code || "",
    order_notes: order.order_notes || "",
    payment_method: order.payment_method,
    payment_status: "pending",
    payment_reference: order.payment_reference || "",
    order_status: "pending",
    subtotal_pkr: Number(order.subtotal_pkr),
    shipping_pkr: Number(order.shipping_pkr),
    total_pkr: Number(order.total_pkr),
    tracking_note: "",
    items: order.items,
    created_at: order.created_at,
    updated_at: order.updated_at,
  };

  const trackingDoc = {
    order_id: orderId,
    order_number: order.order_number,
    order_status: "pending",
    payment_method: order.payment_method,
    payment_status: "pending",
    payment_reference: order.payment_reference || "",
    city: order.city,
    province: order.province,
    subtotal_pkr: Number(order.subtotal_pkr),
    shipping_pkr: Number(order.shipping_pkr),
    total_pkr: Number(order.total_pkr),
    tracking_note: "",
    items: order.items,
    created_at: order.created_at,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, "orders", orderId), orderDoc);
    batch.set(doc(db, "order_tracking", trackingKey), trackingDoc);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderId}`);
  }
}

export async function trackOrderFS(orderNumber: string, phone: string) {
  const key = makeTrackingKey(orderNumber, phone);
  if (!key || !key.includes("_")) return null;
  try {
    const snap = await getDoc(doc(db, "order_tracking", key));
    if (!snap.exists()) return null;
    return snap.data() as {
      order_id: string;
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
      items: Order["items"];
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `order_tracking/${key}`);
  }
}

export async function submitReviewFS(review: {
  id: string;
  product_id: string;
  author_name: string;
  city?: string;
  rating: number;
  title?: string;
  comment: string;
}): Promise<void> {
  try {
    await setDoc(doc(db, "reviews", review.id), {
      product_id: review.product_id,
      author_name: review.author_name,
      city: review.city || "",
      rating: review.rating,
      title: review.title || "",
      comment: review.comment,
      status: "pending",
      created_at: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reviews/${review.id}`);
  }
}

export async function submitContactFS(msg: ContactMessage): Promise<void> {
  try {
    await setDoc(doc(db, "contact_messages", msg.id), {
      name: msg.name,
      email: msg.email,
      phone: msg.phone || "",
      subject: msg.subject || "",
      message: msg.message,
      created_at: msg.created_at || new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `contact_messages/${msg.id}`
    );
  }
}

export async function subscribeNewsletterFS(email: string): Promise<void> {
  const safeId = `sub-${email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "-")
    .slice(0, 100)}`;
  try {
    await setDoc(doc(db, "newsletter_subscribers", safeId), {
      email: email.trim().toLowerCase(),
      consented_at: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `newsletter_subscribers/${safeId}`
    );
  }
}

// ============================================================================
// ADMIN WRITES & QUERIES (requires verified admin session)
// ============================================================================
export async function checkIsDatabaseSeededFS(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, "settings", "store"));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function seedDatabaseFS(
  currentSettings?: SiteSettings
): Promise<void> {
  const batch = writeBatch(db);
  const settings = currentSettings || SEED_SETTINGS;
  batch.set(doc(db, "settings", "store"), sanitizeSettingsPayload(settings));
  for (const cat of SEED_CATEGORIES) {
    batch.set(doc(db, "categories", cat.id), {
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      is_active: cat.is_active,
      sort_order: cat.sort_order,
    });
  }
  for (const product of SEED_PRODUCTS) {
    batch.set(doc(db, "products", product.id), sanitizeProductPayload(product));
  }
  for (const faq of SEED_FAQS) {
    batch.set(doc(db, "faqs", faq.id), {
      question: faq.question,
      answer: faq.answer,
      sort_order: faq.sort_order,
      is_active: faq.is_active,
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, "seed_batch");
  }
}

export async function saveSettingsFS(settings: SiteSettings): Promise<void> {
  try {
    await setDoc(doc(db, "settings", "store"), sanitizeSettingsPayload(settings));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, "settings/store");
  }
}

export async function saveProductFS(product: Product): Promise<void> {
  try {
    await setDoc(doc(db, "products", product.id), sanitizeProductPayload(product));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${product.id}`);
  }
}

export async function deleteProductFS(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "products", productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

export async function listOrdersFS(): Promise<Order[]> {
  try {
    const snap = await getDocs(
      query(collection(db, "orders"), orderBy("created_at", "desc"), limit(150))
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Order, "id">),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "orders");
  }
}

export async function updateOrderFS(
  order: Order,
  patch: {
    order_status?: OrderStatus;
    payment_status?: PaymentStatus;
    payment_reference?: string;
    tracking_note?: string;
  }
): Promise<void> {
  const updatedAt = new Date().toISOString();
  const nextStatus = patch.order_status ?? order.order_status;
  const nextPayStatus = patch.payment_status ?? order.payment_status;
  const nextRef = patch.payment_reference ?? order.payment_reference ?? "";
  const nextNote = patch.tracking_note ?? order.tracking_note ?? "";
  const trackingKey = makeTrackingKey(order.order_number, order.customer_phone);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, "orders", order.id), {
      order_status: nextStatus,
      payment_status: nextPayStatus,
      payment_reference: nextRef,
      tracking_note: nextNote,
      updated_at: updatedAt,
    });
    batch.update(doc(db, "order_tracking", trackingKey), {
      order_status: nextStatus,
      payment_status: nextPayStatus,
      payment_reference: nextRef,
      tracking_note: nextNote,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function listAllReviewsFS(): Promise<Review[]> {
  try {
    const snap = await getDocs(
      query(collection(db, "reviews"), orderBy("created_at", "desc"), limit(150))
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Review, "id">),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "reviews");
  }
}

export async function updateReviewStatusFS(
  reviewId: string,
  status: ReviewStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, "reviews", reviewId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reviews/${reviewId}`);
  }
}

export async function deleteReviewFS(reviewId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "reviews", reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `reviews/${reviewId}`);
  }
}

export async function saveFaqFS(faq: FaqItem): Promise<void> {
  try {
    await setDoc(doc(db, "faqs", faq.id), {
      question: faq.question,
      answer: faq.answer,
      sort_order: Number(faq.sort_order),
      is_active: Boolean(faq.is_active),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `faqs/${faq.id}`);
  }
}

export async function deleteFaqFS(faqId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "faqs", faqId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `faqs/${faqId}`);
  }
}

export async function listInboxFS(): Promise<{
  messages: ContactMessage[];
  subscribers: NewsletterSubscriber[];
}> {
  try {
    const [msgSnap, subSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, "contact_messages"),
          orderBy("created_at", "desc"),
          limit(150)
        )
      ),
      getDocs(
        query(
          collection(db, "newsletter_subscribers"),
          orderBy("consented_at", "desc"),
          limit(200)
        )
      ),
    ]);
    return {
      messages: msgSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ContactMessage, "id">),
      })),
      subscribers: subSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<NewsletterSubscriber, "id">),
      })),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "inbox");
  }
}

export async function deleteContactFS(messageId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "contact_messages", messageId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `contact_messages/${messageId}`
    );
  }
}

// ============================================================================
// CUSTOMER SAVED ADDRESSES
// ============================================================================
export async function getAddressesFS(userId: string): Promise<SavedAddress[]> {
  try {
    const snap = await getDocs(
      query(collection(db, "users", userId, "addresses"), limit(20))
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SavedAddress, "id">),
    }));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      `users/${userId}/addresses`
    );
  }
}

export async function addAddressFS(
  userId: string,
  addr: Omit<SavedAddress, "id" | "user_id">
): Promise<SavedAddress> {
  const id = `addr-${Date.now()}`;
  const docData = {
    user_id: userId,
    label: addr.label,
    full_name: addr.full_name,
    phone: addr.phone,
    province: addr.province,
    city: addr.city,
    address_line: addr.address_line,
    postal_code: addr.postal_code || "",
    is_default: Boolean(addr.is_default),
  };
  try {
    await setDoc(doc(db, "users", userId, "addresses", id), docData);
    return { id, ...docData };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `users/${userId}/addresses/${id}`
    );
  }
}

export async function deleteAddressFS(
  userId: string,
  addressId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, "users", userId, "addresses", addressId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `users/${userId}/addresses/${addressId}`
    );
  }
}
