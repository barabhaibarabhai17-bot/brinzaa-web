import { NextRequest, NextResponse } from "next/server";
import {
  base64UrlToString,
  hmacSha256Base64Url,
  stringToBase64Url,
  verifyHmacSha256Base64Url,
  importRsaJwkVerifyKey,
  verifyRs256JwtSignature,
} from "./cryptoWeb";
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  getConfiguredSessionSecret,
  getFirebaseServerConfig,
} from "./firebaseServerConfig";
import { getDocument } from "./firestoreRest";

/**
 * Cloudflare Workers-compatible Firebase ID token verification, session cookie
 * handling, and server-side RBAC authorization foundation.
 *
 * Security invariants:
 * - Verifies RS256 signatures against Google's official public JWKs (no IAM required).
 * - Never trusts client-provided roles, UIDs, or unverified email claims.
 * - Uses a distinct cookie name (`brinzaa_fb_session`) during Phase 2 so the
 *   existing login experience continues working untouched until Phase 3.
 * - Never falls back to a hardcoded signing secret.
 */

export const FIREBASE_SESSION_COOKIE_NAME = "brinzaa_fb_session";

const GOOGLE_JWK_URL =
  "https://www.googleapis.com/robot/v1/metadata/jwk/securetoken@system.gserviceaccount.com";
const DEFAULT_JWK_CACHE_SECONDS = 3600;
const CLOCK_SKEW_SECONDS = 30;
const DEFAULT_SESSION_TTL_SECONDS = 60 * 60; // 1 hour (matches Firebase ID token TTL)

interface GoogleJwk extends JsonWebKey {
  kid?: string;
}

interface JwkCache {
  keys: Map<string, CryptoKey>;
  expiresAtEpochSec: number;
}

let jwkCache: JwkCache | null = null;
let inFlightJwkPromise: Promise<Map<string, CryptoKey>> | null = null;

export interface VerifiedFirebaseIdentity {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture: string;
  authTime: number;
  issuedAt: number;
  expiresAt: number;
  signInProvider: string;
  idToken?: string;
}

export interface ServerAuthUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture: string;
  role: "admin" | "customer";
  authSource: "bearer" | "cookie";
  /**
   * Verified Firebase ID token for the current Bearer-authenticated request only.
   * Never persisted in cookies or returned to clients.
   */
  idToken?: string;
}

interface SignedSessionCookiePayload {
  uid: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture: string;
  iat: number;
  exp: number;
}

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return DEFAULT_JWK_CACHE_SECONDS;
  const match = cacheControl.match(/max-age=(\d+)/i);
  if (!match) return DEFAULT_JWK_CACHE_SECONDS;
  const parsed = Number(match[1]);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_JWK_CACHE_SECONDS;
  return Math.min(parsed, 86_400);
}

async function fetchGooglePublicKeys(
  forceRefresh = false
): Promise<Map<string, CryptoKey>> {
  const nowSec = Math.floor(Date.now() / 1000);
  if (!forceRefresh && jwkCache && jwkCache.expiresAtEpochSec > nowSec) {
    return jwkCache.keys;
  }

  if (!forceRefresh && inFlightJwkPromise) {
    return inFlightJwkPromise;
  }

  const promise = (async () => {
    try {
      const res = await fetch(GOOGLE_JWK_URL, {
        method: "GET",
        signal: AbortSignal.timeout(8_000),
      });
      if (!res.ok) {
        throw new Error(`Failed to fetch Google JWKs (${res.status})`);
      }

      const json = (await res.json()) as { keys?: GoogleJwk[] };
      const keys = new Map<string, CryptoKey>();
      for (const jwk of json.keys || []) {
        if (!jwk.kid) continue;
        const cryptoKey = await importRsaJwkVerifyKey(jwk);
        keys.set(jwk.kid, cryptoKey);
      }

      const ttl = parseMaxAgeSeconds(res.headers.get("cache-control"));
      jwkCache = {
        keys,
        expiresAtEpochSec: Math.floor(Date.now() / 1000) + ttl,
      };
      return keys;
    } finally {
      inFlightJwkPromise = null;
    }
  })();

  inFlightJwkPromise = promise;
  return promise;
}

/**
 * Cryptographically verifies a Firebase Auth ID token using Google's public
 * RS256 signing keys. Requires NO private key or IAM permissions.
 */
export async function verifyFirebaseIdToken(
  idToken: string
): Promise<VerifiedFirebaseIdentity | null> {
  if (!idToken || typeof idToken !== "string") return null;
  const parts = idToken.trim().split(".");
  if (parts.length !== 3) return null;

  const [encodedHeader, encodedPayload, encodedSignature] = parts;

  let header: { alg?: string; kid?: string };
  let payload: {
    iss?: string;
    aud?: string;
    sub?: string;
    user_id?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    firebase?: { sign_in_provider?: string };
  };

  try {
    header = JSON.parse(base64UrlToString(encodedHeader));
    payload = JSON.parse(base64UrlToString(encodedPayload));
  } catch {
    return null;
  }

  if (header.alg !== "RS256" || !header.kid) {
    return null;
  }

  const { projectId } = getFirebaseServerConfig();
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  const nowSec = Math.floor(Date.now() / 1000);

  if (payload.iss !== expectedIssuer) return null;
  if (payload.aud !== projectId) return null;
  if (typeof payload.sub !== "string" || payload.sub.length === 0 || payload.sub.length > 128) {
    return null;
  }
  if (typeof payload.exp !== "number" || payload.exp <= nowSec - CLOCK_SKEW_SECONDS) {
    return null;
  }
  if (typeof payload.iat !== "number" || payload.iat > nowSec + CLOCK_SKEW_SECONDS) {
    return null;
  }
  if (
    typeof payload.auth_time === "number" &&
    payload.auth_time > nowSec + CLOCK_SKEW_SECONDS
  ) {
    return null;
  }

  let keys = await fetchGooglePublicKeys(false);
  let publicKey = keys.get(header.kid);
  if (!publicKey) {
    // Handle key rotation once
    keys = await fetchGooglePublicKeys(true);
    publicKey = keys.get(header.kid);
  }
  if (!publicKey) return null;

  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const valid = await verifyRs256JwtSignature(
    signingInput,
    encodedSignature,
    publicKey
  );
  if (!valid) return null;

  return {
    uid: payload.sub,
    email: typeof payload.email === "string" ? payload.email.toLowerCase() : "",
    emailVerified: payload.email_verified === true,
    name: typeof payload.name === "string" ? payload.name : "",
    picture: typeof payload.picture === "string" ? payload.picture : "",
    authTime: typeof payload.auth_time === "number" ? payload.auth_time : payload.iat,
    issuedAt: payload.iat,
    expiresAt: payload.exp,
    signInProvider:
      typeof payload.firebase?.sign_in_provider === "string"
        ? payload.firebase.sign_in_provider
        : "unknown",
    idToken: idToken.trim(),
  };
}

// ============================================================================
// SERVER-SIDE SIGNED SESSION COOKIE (NO HARDCODED SECRET FALLBACK)
// ============================================================================

export async function createFirebaseSessionCookieToken(
  identity: Pick<
    VerifiedFirebaseIdentity,
    "uid" | "email" | "emailVerified" | "name" | "picture"
  >,
  ttlSeconds = DEFAULT_SESSION_TTL_SECONDS
): Promise<string> {
  const secret = getConfiguredSessionSecret();
  if (!secret) {
    throw new Error(
      "SESSION_SECRET is not configured. Refusing to sign session cookie without a secret."
    );
  }

  const nowSec = Math.floor(Date.now() / 1000);
  // Role is intentionally omitted from the cookie and always re-resolved server-side.
  const payload: SignedSessionCookiePayload = {
    uid: identity.uid,
    email: identity.email.toLowerCase(),
    emailVerified: identity.emailVerified,
    name: identity.name,
    picture: identity.picture,
    iat: nowSec,
    exp: nowSec + Math.min(Math.max(ttlSeconds, 60), 60 * 60 * 24 * 7),
  };

  const encoded = stringToBase64Url(JSON.stringify(payload));
  const signature = await hmacSha256Base64Url(encoded, secret);
  return `${encoded}.${signature}`;
}

export async function verifyFirebaseSessionCookieToken(
  token: string
): Promise<SignedSessionCookiePayload | null> {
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
    ) as SignedSessionCookiePayload;
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      !payload.uid ||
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

function isHttpsRequest(req?: Request | NextRequest): boolean {
  if (!req) return process.env.NODE_ENV === "production";
  const forwardedProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwardedProto) return forwardedProto === "https";
  return req.url.startsWith("https://") || process.env.NODE_ENV === "production";
}

export function setFirebaseSessionCookie(
  res: NextResponse,
  token: string,
  maxAgeSeconds = DEFAULT_SESSION_TTL_SECONDS,
  req?: Request | NextRequest
): void {
  res.cookies.set(FIREBASE_SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isHttpsRequest(req),
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export function clearFirebaseSessionCookie(
  res: NextResponse,
  req?: Request | NextRequest
): void {
  res.cookies.set(FIREBASE_SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: isHttpsRequest(req),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

// ============================================================================
// SERVER-SIDE RBAC / ADMIN RESOLUTION
// ============================================================================

/**
 * Resolves admin status strictly on the server, matching `firestore.rules`.
 * - Requires `emailVerified === true`.
 * - Checks bootstrapped admin email (`barabhaibarabhai17@gmail.com`) OR
 *   existence of `/admins/{uid}` in the existing named Firestore database.
 */
export async function resolveServerIsAdmin(
  identity: { uid: string; email: string; emailVerified: boolean },
  userIdToken?: string
): Promise<boolean> {
  if (!identity.emailVerified) return false;
  if (identity.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) {
    return true;
  }

  const cfg = getFirebaseServerConfig();
  const hasServiceAccount = Boolean(cfg.clientEmail && cfg.privateKeyPem);

  // Use service account when configured; otherwise verify `/admins/{uid}` under the
  // caller's own verified ID token (allowed by firestore.rules `request.auth.uid == adminUid`).
  if (!hasServiceAccount && !userIdToken) {
    return false;
  }

  try {
    const doc = await getDocument<{ role?: string }>(
      "admins",
      identity.uid,
      hasServiceAccount ? undefined : { userIdToken }
    );
    return doc !== null;
  } catch {
    return false;
  }
}

// ============================================================================
// REQUEST AUTHENTICATION & AUTHORIZATION GUARDS
// ============================================================================

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.get("authorization") || req.headers.get("Authorization");
  if (!header) return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

/**
 * Verifies CSRF Origin alignment for mutating requests authenticated via cookies.
 * Bearer-token requests are inherently immune to ambient cookie CSRF.
 */
export function verifySameOriginForCookieAuth(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }

  const origin = req.headers.get("origin");
  if (!origin) return false;

  const { siteUrl } = getFirebaseServerConfig();
  const forwardedHost = req.headers.get("x-forwarded-host");
  const host = forwardedHost || req.headers.get("host");

  try {
    const originUrl = new URL(origin);
    if (host && originUrl.host.toLowerCase() === host.toLowerCase()) {
      return true;
    }
    const configuredUrl = new URL(siteUrl);
    if (originUrl.origin.toLowerCase() === configuredUrl.origin.toLowerCase()) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Authenticates an incoming request from either:
 * 1. `Authorization: Bearer <firebase-id-token>` (preferred for API/SPA calls)
 * 2. Signed `brinzaa_fb_session` HTTP-only cookie
 *
 * Always resolves admin role on the server — never trusts client payloads.
 */
export async function getVerifiedRequestUser(
  req: Request | NextRequest
): Promise<ServerAuthUser | null> {
  const bearer = extractBearerToken(req);
  if (bearer) {
    const verified = await verifyFirebaseIdToken(bearer);
    if (!verified) return null;
    const isAdmin = await resolveServerIsAdmin(verified, verified.idToken);
    return {
      uid: verified.uid,
      email: verified.email,
      emailVerified: verified.emailVerified,
      name: verified.name,
      picture: verified.picture,
      role: isAdmin ? "admin" : "customer",
      authSource: "bearer",
      idToken: verified.idToken,
    };
  }

  let cookieToken: string | undefined;
  if ("cookies" in req && typeof req.cookies?.get === "function") {
    cookieToken = req.cookies.get(FIREBASE_SESSION_COOKIE_NAME)?.value;
  } else {
    const rawCookie = req.headers.get("cookie") || "";
    const match = rawCookie.match(
      new RegExp(`(?:^|;\\s*)${FIREBASE_SESSION_COOKIE_NAME}=([^;]+)`)
    );
    cookieToken = match ? decodeURIComponent(match[1]) : undefined;
  }

  if (!cookieToken) return null;
  if (!verifySameOriginForCookieAuth(req)) return null;

  const session = await verifyFirebaseSessionCookieToken(cookieToken);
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
}

export async function requireAuthenticatedUser(
  req: Request | NextRequest
): Promise<
  | { user: ServerAuthUser; response: null }
  | { user: null; response: NextResponse }
> {
  const user = await getVerifiedRequestUser(req);
  if (!user) {
    return {
      user: null,
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }
  return { user, response: null };
}

export async function requireAdminUser(
  req: Request | NextRequest
): Promise<
  | { user: ServerAuthUser; response: null }
  | { user: null; response: NextResponse }
> {
  const { user, response } = await requireAuthenticatedUser(req);
  if (response || !user) {
    return { user: null, response };
  }
  if (user.role !== "admin") {
    return {
      user: null,
      response: NextResponse.json(
        { error: "Admin permissions required." },
        { status: 403 }
      ),
    };
  }
  return { user, response: null };
}
