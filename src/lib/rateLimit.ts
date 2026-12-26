import { NextResponse } from "next/server";

/**
 * Bounded in-memory sliding-window rate limiter (Cloudflare Workers compatible).
 *
 * NOTE: In-memory state is scoped per runtime isolate/instance. For global
 * distributed enforcement across all Cloudflare edge POPs, pair this with
 * Cloudflare WAF Rate Limiting Rules and/or Cloudflare Turnstile.
 */

interface RateBucket {
  timestamps: number[];
  expiresAt: number;
}

const buckets = new Map<string, RateBucket>();
const MAX_BUCKETS = 2_000;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

function pruneBuckets(now: number): void {
  if (buckets.size <= MAX_BUCKETS) return;
  for (const [k, v] of buckets.entries()) {
    if (v.expiresAt <= now) {
      buckets.delete(k);
    }
  }
  // If still above cap under burst traffic, drop oldest entries deterministically
  if (buckets.size > MAX_BUCKETS) {
    const excess = buckets.size - MAX_BUCKETS;
    let removed = 0;
    for (const k of buckets.keys()) {
      buckets.delete(k);
      removed++;
      if (removed >= excess) break;
    }
  }
}

export function getClientIp(req: Request): string {
  const cfIp = req.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp.slice(0, 64);

  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }

  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);

  return "unknown";
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const windowStart = now - windowMs;
  pruneBuckets(now);

  const existing = buckets.get(key);
  const timestamps = existing
    ? existing.timestamps.filter((ts) => ts > windowStart)
    : [];

  if (timestamps.length >= maxRequests) {
    const oldestInWindow = timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldestInWindow + windowMs - now) / 1000)
    );
    buckets.set(key, { timestamps, expiresAt: now + windowMs });
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  timestamps.push(now);
  buckets.set(key, { timestamps, expiresAt: now + windowMs });

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - timestamps.length),
    retryAfterSeconds: 0,
  };
}

export function rateLimitResponse(
  retryAfterSeconds: number,
  message = "Too many requests. Please wait a moment and try again."
): NextResponse {
  return NextResponse.json(
    { error: message, code: "RATE_LIMITED" },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
        "X-RateLimit-Remaining": "0",
        "Cache-Control": "no-store",
      },
    }
  );
}

/**
 * Checks optional hidden honeypot fields commonly filled by automated bots.
 */
export function isHoneypotTriggered(payload: unknown): boolean {
  if (!payload || typeof payload !== "object") return false;
  const record = payload as Record<string, unknown>;
  const hp = record.website ?? record._hp;
  return typeof hp === "string" && hp.trim().length > 0;
}

/**
 * Counts HTTP/HTTPS/www links inside free-text submissions to curb link spam.
 */
export function countUrls(text: string): number {
  const matches = text.match(/(?:https?:\/\/|www\.)\S+/gi);
  return matches ? matches.length : 0;
}
