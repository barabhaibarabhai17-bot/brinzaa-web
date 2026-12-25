import crypto from "crypto";
import { cookies } from "next/headers";
import type { UserProfile } from "@/types";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "./supabase/server";
import { createAdminSupabaseClient } from "./supabase/admin";

export const SESSION_COOKIE_NAME = "brinzaa_session";

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    "brinzaa-dev-only-session-secret-change-in-production"
  );
}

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

interface SessionPayload {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: "customer" | "admin";
  exp: number;
}

export function createSessionToken(
  user: Omit<SessionPayload, "exp">,
  ttlSeconds = 60 * 60 * 24 * 7
): string {
  const payload: SessionPayload = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expected = crypto
      .createHmac("sha256", getSessionSecret())
      .update(encoded)
      .digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<UserProfile | null> {
  // Supabase Auth path when configured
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

  // Signed HTTP-only cookie fallback for local evaluation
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
