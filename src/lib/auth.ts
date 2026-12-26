import crypto from "crypto";
import { cookies, headers } from "next/headers";
import type { UserProfile } from "@/types";
import {
  FIREBASE_SESSION_COOKIE_NAME,
  resolveServerIsAdmin,
  verifyFirebaseIdToken,
  verifyFirebaseSessionCookieToken,
} from "./firebaseAuthServer";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "./supabase/server";
import { createAdminSupabaseClient } from "./supabase/admin";

export const SESSION_COOKIE_NAME = "brinzaa_session";

function getLegacySessionSecret(): string | null {
  const val = process.env.SESSION_SECRET?.trim();
  return val && val.length > 0 ? val : null;
}

/**
 * Retained strictly for compatibility with `src/lib/db.ts` until Phase 4
 * removes the legacy database module. New auth uses Firebase Authentication.
 */
export function hashPassword(password: string, salt?: string): string {
  const actualSalt = salt || crypto.randomBytes(16).toString("hex");
  const derived = crypto
    .scryptSync(password, actualSalt, 64)
    .toString("hex");
  return `${actualSalt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

interface LegacySessionPayload {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: "customer" | "admin";
  exp: number;
}

export function verifySessionToken(token: string): LegacySessionPayload | null {
  const secret = getLegacySessionSecret();
  if (!secret) return null;

  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expected = crypto
      .createHmac("sha256", secret)
      .update(encoded)
      .digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as LegacySessionPayload;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

/**
 * Resolves the current authenticated user for existing server routes:
 * 1. Verifies `Authorization: Bearer <firebase-id-token>` via Google JWKs.
 * 2. Verifies signed `brinzaa_fb_session` HttpOnly cookie (role always re-resolved server-side).
 * 3. Temporary non-breaking read-only fallback for existing Supabase / legacy cookies until Phase 4.
 */
export async function getCurrentUser(): Promise<UserProfile | null> {
  // 1. Unified Firebase Bearer ID token
  try {
    const headerStore = await headers();
    const authHeader =
      headerStore.get("authorization") || headerStore.get("Authorization");
    if (authHeader) {
      const match = authHeader.match(/^Bearer\s+(.+)$/i);
      if (match) {
        const verified = await verifyFirebaseIdToken(match[1].trim());
        if (!verified) return null;
        const isAdmin = await resolveServerIsAdmin(verified, verified.idToken);
        return {
          id: verified.uid,
          email: verified.email,
          full_name: verified.name,
          phone: "",
          role: isAdmin ? "admin" : "customer",
          created_at: new Date(verified.authTime * 1000).toISOString(),
        };
      }
    }
  } catch {
    // `headers()` may not be available outside request context
  }

  // 2. Unified Firebase signed HttpOnly session cookie
  try {
    const cookieStore = await cookies();
    const fbCookie = cookieStore.get(FIREBASE_SESSION_COOKIE_NAME)?.value;
    if (fbCookie) {
      const session = await verifyFirebaseSessionCookieToken(fbCookie);
      if (session) {
        const isAdmin = await resolveServerIsAdmin(session);
        return {
          id: session.uid,
          email: session.email,
          full_name: session.name,
          phone: "",
          role: isAdmin ? "admin" : "customer",
          created_at: new Date(session.iat * 1000).toISOString(),
        };
      }
    }
  } catch {
    // `cookies()` unavailable outside request context
  }

  // 3. Temporary Supabase read-only bridge (if configured externally)
  if (isSupabaseServerConfigured()) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return null;

      const admin = createAdminSupabaseClient();
      const reader = admin || supabase;
      const { data: profile } = await reader
        .from("user_profiles")
        .select("id, email, full_name, phone, role, created_at")
        .eq("id", user.id)
        .maybeSingle();

      if (profile) {
        return profile as UserProfile;
      }

      return {
        id: user.id,
        email: user.email || "",
        full_name: (user.user_metadata?.full_name as string) || "",
        phone: "",
        role: "customer",
        created_at: user.created_at,
      };
    }
  }

  // 4. Temporary legacy signed cookie (only when SESSION_SECRET is configured)
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const session = verifySessionToken(token);
  if (!session) return null;

  return {
    id: session.id,
    email: session.email,
    full_name: session.full_name,
    phone: session.phone,
    role: session.role,
    created_at: new Date().toISOString(),
  };
}

export async function requireAdmin(): Promise<UserProfile | null> {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return null;
  return user;
}
