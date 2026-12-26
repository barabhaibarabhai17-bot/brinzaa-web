import { cookies } from "next/headers";
import type { Category, FaqItem, Product, Review, SiteSettings } from "@/types";
import {
  base64UrlToString,
  hmacSha256Base64Url,
  stringToBase64Url,
  verifyHmacSha256Base64Url,
} from "./cryptoWeb";
import {
  FIREBASE_SESSION_COOKIE_NAME,
  resolveServerIsAdmin,
  verifyFirebaseSessionCookieToken,
  type ServerAuthUser,
} from "./firebaseAuthServer";
import { getConfiguredSessionSecret } from "./firebaseServerConfig";
import {
  getOrderByNumber,
  getOrderTrackingByKey,
  getProductBySlug,
  getSiteSettingsWithFallback,
  listApprovedReviews,
  listCategories,
  listFaqs,
  listProducts,
  type OrderTrackingSummary,
} from "./firestoreRepository";
import { FirestoreServiceError, type FirestoreErrorCode } from "./firestoreRest";
import { makeTrackingKey } from "./format";
import { SEED_SETTINGS } from "./seed";

/**
 * Centralized Storefront SSR data loader (Cloudflare Workers compatible).
 * Reads exclusively from `src/lib/firestoreRepository.ts`.
 *
 * Security & reliability invariants:
 * - Zero `@/lib/db`, local JSON, or Supabase fallbacks.
 * - Never exposes service-account credentials or secret names to UI/clients.
 * - Never returns fake/seed products, reviews, or FAQs when Firestore is unavailable.
 * - Settings return read-only static brand copy ONLY for layout shell continuity
 *   alongside an explicit `errorCode` / `isLive: false` flag so data pages show
 *   a clear controlled notice instead of crashing the whole site or failing silently.
 * - Order confirmation requires either a verified HMAC confirmation token
 *   (issued by `POST /api/orders`) or a verified owner/admin Firebase session.
 */

const CONFIRMATION_TOKEN_TTL_SECONDS = 60 * 60 * 2; // 2 hours
const CLOCK_SKEW_SECONDS = 30;

export interface StorefrontErrorInfo {
  errorCode: FirestoreErrorCode | null;
  errorMessage: string | null;
}

function classifyStorefrontError(
  err: unknown,
  context: string
): { errorCode: FirestoreErrorCode; errorMessage: string } {
  if (err instanceof FirestoreServiceError) {
    if (err.code === "CONFIG_MISSING") {
      console.warn(`[SSR ${context}] Firebase service account not configured`, {
        path: err.path,
      });
      return {
        errorCode: "CONFIG_MISSING",
        errorMessage:
          "Live store data is unavailable because the database connection is not yet configured for this environment.",
      };
    }
    console.error(`[SSR ${context}] Firestore error`, {
      code: err.code,
      status: err.status,
      path: err.path,
    });
    if (err.code === "QUOTA_EXCEEDED") {
      return {
        errorCode: "QUOTA_EXCEEDED",
        errorMessage:
          "Store data is temporarily busy. Please refresh the page in a moment.",
      };
    }
    return {
      errorCode: err.code,
      errorMessage:
        "Unable to load live store data right now. Please try again shortly.",
    };
  }

  console.error(`[SSR ${context}] Unexpected error`, {
    message: err instanceof Error ? err.message : "unknown",
  });
  return {
    errorCode: "UNKNOWN",
    errorMessage:
      "Unable to load live store data right now. Please try again shortly.",
  };
}

// ============================================================================
// SITE SETTINGS (Layout / About / Contact / Checkout)
// ============================================================================

export interface SiteSettingsSSRResult extends StorefrontErrorInfo {
  settings: SiteSettings;
  isLive: boolean;
}

export async function loadSiteSettingsSSR(): Promise<SiteSettingsSSRResult> {
  try {
    const settings = await getSiteSettingsWithFallback();
    return {
      settings,
      isLive: true,
      errorCode: null,
      errorMessage: null,
    };
  } catch (err) {
    const classified = classifyStorefrontError(err, "settings");
    return {
      settings: { ...SEED_SETTINGS },
      isLive: false,
      ...classified,
    };
  }
}

// ============================================================================
// STOREFRONT CATALOG (Shop page)
// ============================================================================

export interface StorefrontCatalogSSRResult extends StorefrontErrorInfo {
  products: Product[];
  categories: Category[];
}

export async function loadStorefrontCatalogSSR(): Promise<StorefrontCatalogSSRResult> {
  try {
    const [products, categories] = await Promise.all([
      listProducts({ includeInactive: false }),
      listCategories({ includeInactive: false }),
    ]);
    return {
      products,
      categories,
      errorCode: null,
      errorMessage: null,
    };
  } catch (err) {
    return {
      products: [],
      categories: [],
      ...classifyStorefrontError(err, "shop"),
    };
  }
}

// ============================================================================
// HOME PAGE
// ============================================================================

export interface HomePageSSRResult extends StorefrontErrorInfo {
  settings: SiteSettings;
  settingsIsLive: boolean;
  products: Product[];
  reviews: Review[];
  faqs: FaqItem[];
}

export async function loadHomePageDataSSR(): Promise<HomePageSSRResult> {
  const [settingsRes, productsRes, reviewsRes, faqsRes] =
    await Promise.allSettled([
      getSiteSettingsWithFallback(),
      listProducts({ includeInactive: false }),
      listApprovedReviews(),
      listFaqs({ includeInactive: false }),
    ]);

  const errors: Array<{ errorCode: FirestoreErrorCode; errorMessage: string }> =
    [];

  let settings: SiteSettings = { ...SEED_SETTINGS };
  let settingsIsLive = false;
  if (settingsRes.status === "fulfilled") {
    settings = settingsRes.value;
    settingsIsLive = true;
  } else {
    errors.push(classifyStorefrontError(settingsRes.reason, "home.settings"));
  }

  let products: Product[] = [];
  if (productsRes.status === "fulfilled") {
    products = productsRes.value;
  } else {
    errors.push(classifyStorefrontError(productsRes.reason, "home.products"));
  }

  let reviews: Review[] = [];
  if (reviewsRes.status === "fulfilled") {
    reviews = reviewsRes.value;
  } else {
    errors.push(classifyStorefrontError(reviewsRes.reason, "home.reviews"));
  }

  let faqs: FaqItem[] = [];
  if (faqsRes.status === "fulfilled") {
    faqs = faqsRes.value;
  } else {
    errors.push(classifyStorefrontError(faqsRes.reason, "home.faqs"));
  }

  const firstError = errors[0] ?? null;

  return {
    settings,
    settingsIsLive,
    products,
    reviews,
    faqs,
    errorCode: firstError?.errorCode ?? null,
    errorMessage: firstError?.errorMessage ?? null,
  };
}

// ============================================================================
// PRODUCT DETAIL PAGE
// ============================================================================

export interface ProductDetailSSRResult extends StorefrontErrorInfo {
  product: Product | null;
  reviews: Review[];
  related: Product[];
}

export async function loadProductBySlugSSR(
  slug: string
): Promise<ProductDetailSSRResult> {
  try {
    const product = await getProductBySlug(slug);
    if (!product || !product.is_active) {
      return {
        product: null,
        reviews: [],
        related: [],
        errorCode: null,
        errorMessage: null,
      };
    }

    const [reviews, allProducts] = await Promise.all([
      listApprovedReviews(product.id),
      listProducts({ includeInactive: false }),
    ]);

    return {
      product,
      reviews,
      related: allProducts.filter((p) => p.id !== product.id).slice(0, 3),
      errorCode: null,
      errorMessage: null,
    };
  } catch (err) {
    return {
      product: null,
      reviews: [],
      related: [],
      ...classifyStorefrontError(err, "product"),
    };
  }
}

// ============================================================================
// SIGNED ORDER CONFIRMATION TOKEN (NO RAW PHONE OR PII IN URL)
// ============================================================================

interface ConfirmationTokenPayload {
  ord: string;
  tk: string;
  iat: number;
  exp: number;
}

/**
 * Signs a short-lived HMAC-SHA256 confirmation token for guest checkout redirects.
 * Returns `null` when `SESSION_SECRET` is not configured (never uses a fallback secret).
 */
export async function createOrderConfirmationToken(
  orderNumber: string,
  customerPhone: string
): Promise<string | null> {
  const secret = getConfiguredSessionSecret();
  if (!secret) return null;

  const cleanOrderNumber = orderNumber.trim().toUpperCase();
  const trackingKey = makeTrackingKey(cleanOrderNumber, customerPhone);
  if (!cleanOrderNumber || !trackingKey.includes("_")) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  const payload: ConfirmationTokenPayload = {
    ord: cleanOrderNumber,
    tk: trackingKey,
    iat: nowSec,
    exp: nowSec + CONFIRMATION_TOKEN_TTL_SECONDS,
  };

  const encoded = stringToBase64Url(JSON.stringify(payload));
  const signature = await hmacSha256Base64Url(encoded, secret);
  return `${encoded}.${signature}`;
}

export async function verifyOrderConfirmationToken(
  token: string,
  expectedOrderNumber: string
): Promise<ConfirmationTokenPayload | null> {
  const secret = getConfiguredSessionSecret();
  if (!secret || !token) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;

  const valid = await verifyHmacSha256Base64Url(encoded, signature, secret);
  if (!valid) return null;

  try {
    const payload = JSON.parse(
      base64UrlToString(encoded)
    ) as ConfirmationTokenPayload;
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      !payload.ord ||
      !payload.tk ||
      payload.ord !== expectedOrderNumber.trim().toUpperCase() ||
      typeof payload.exp !== "number" ||
      payload.exp <= nowSec - CLOCK_SKEW_SECONDS
    ) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

async function getVerifiedSessionUserFromCookies(): Promise<ServerAuthUser | null> {
  try {
    const cookieStore = await cookies();
    const fbCookie = cookieStore.get(FIREBASE_SESSION_COOKIE_NAME)?.value;
    if (!fbCookie) return null;

    const session = await verifyFirebaseSessionCookieToken(fbCookie);
    if (!session) return null;

    const isAdmin = await resolveServerIsAdmin(session);
    return {
      uid: session.uid,
      email: session.email,
      emailVerified: session.emailVerified,
      name: session.name,
      picture: session.picture,
      role: isAdmin ? "admin" : "customer",
      authSource: "cookie",
    };
  } catch {
    return null;
  }
}

export type OrderConfirmationStatus =
  | "authorized"
  | "not_found"
  | "verification_required"
  | "unavailable";

export interface OrderConfirmationSSRResult extends StorefrontErrorInfo {
  status: OrderConfirmationStatus;
  summary: OrderTrackingSummary | null;
}

/**
 * Loads non-PII order confirmation summary strictly after verifying either:
 * 1. A valid signed `confirmation_token` (`?token=...`) from `POST /api/orders`, OR
 * 2. A verified Firebase session cookie belonging to the order owner or an admin.
 */
export async function loadOrderConfirmationSSR(
  orderNumber: string,
  confirmationToken?: string
): Promise<OrderConfirmationSSRResult> {
  const cleanOrderNumber = orderNumber.trim().toUpperCase();

  try {
    // 1. Signed guest confirmation token (reads non-PII `order_tracking` projection)
    if (confirmationToken) {
      const payload = await verifyOrderConfirmationToken(
        confirmationToken,
        cleanOrderNumber
      );
      if (payload) {
        const tracking = await getOrderTrackingByKey(payload.tk);
        if (!tracking) {
          return {
            status: "not_found",
            summary: null,
            errorCode: null,
            errorMessage: null,
          };
        }
        return {
          status: "authorized",
          summary: tracking,
          errorCode: null,
          errorMessage: null,
        };
      }
    }

    // 2. Verified Firebase owner or admin session cookie
    const user = await getVerifiedSessionUserFromCookies();
    if (user) {
      try {
        const order = await getOrderByNumber(user, cleanOrderNumber);
        if (!order) {
          return {
            status: "not_found",
            summary: null,
            errorCode: null,
            errorMessage: null,
          };
        }
        return {
          status: "authorized",
          summary: {
            order_id: order.id,
            order_number: order.order_number,
            order_status: order.order_status,
            payment_method: order.payment_method,
            payment_status: order.payment_status,
            payment_reference: order.payment_reference,
            city: order.city,
            province: order.province,
            subtotal_pkr: order.subtotal_pkr,
            shipping_pkr: order.shipping_pkr,
            total_pkr: order.total_pkr,
            tracking_note: order.tracking_note,
            items: order.items,
            created_at: order.created_at,
          },
          errorCode: null,
          errorMessage: null,
        };
      } catch (err) {
        if (err instanceof FirestoreServiceError && err.code === "PERMISSION_DENIED") {
          return {
            status: "verification_required",
            summary: null,
            errorCode: null,
            errorMessage: null,
          };
        }
        throw err;
      }
    }

    // No valid confirmation token or authorized session — never leak order existence/details
    return {
      status: "verification_required",
      summary: null,
      errorCode: null,
      errorMessage: null,
    };
  } catch (err) {
    return {
      status: "unavailable",
      summary: null,
      ...classifyStorefrontError(err, "order-confirmation"),
    };
  }
}
