import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createFirebaseSessionCookieToken,
  extractBearerToken,
  resolveServerIsAdmin,
  setFirebaseSessionCookie,
  verifyFirebaseIdToken,
  verifySameOriginForCookieAuth,
  clearFirebaseSessionCookie,
} from "@/lib/firebaseAuthServer";
import { getConfiguredSessionSecret } from "@/lib/firebaseServerConfig";
import { SESSION_COOKIE_NAME } from "@/lib/auth";

const sessionBodySchema = z.object({
  idToken: z.string().min(20).optional(),
});

/**
 * POST /api/auth/session
 * Exchanges a verified Firebase ID token for a secure HttpOnly signed session cookie.
 * Never trusts client-provided roles or email strings.
 */
export async function POST(req: NextRequest) {
  try {
    let bodyToken: string | undefined;
    try {
      const json = await req.json();
      const parsed = sessionBodySchema.safeParse(json);
      if (parsed.success) {
        bodyToken = parsed.data.idToken;
      }
    } catch {
      // Allow Authorization: Bearer <idToken> with empty body
    }

    const idToken = extractBearerToken(req) || bodyToken;
    if (!idToken) {
      return NextResponse.json(
        { error: "Firebase ID token is required." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const verified = await verifyFirebaseIdToken(idToken);
    if (!verified) {
      return NextResponse.json(
        { error: "Invalid or expired Firebase authentication token." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    const isAdmin = await resolveServerIsAdmin(verified, verified.idToken);
    const user = {
      id: verified.uid,
      email: verified.email,
      emailVerified: verified.emailVerified,
      full_name: verified.name,
      phone: "",
      picture: verified.picture,
      role: (isAdmin ? "admin" : "customer") as "admin" | "customer",
      authSource: "bearer" as const,
      created_at: new Date(verified.authTime * 1000).toISOString(),
    };

    const hasSessionSecret = Boolean(getConfiguredSessionSecret());
    const res = NextResponse.json(
      {
        user,
        sessionCookieSet: hasSessionSecret,
        ...(hasSessionSecret
          ? {}
          : {
              warning:
                "SESSION_SECRET is not configured yet. Using Bearer token verification only.",
            }),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );

    if (hasSessionSecret) {
      const maxAge = Math.max(
        60,
        Math.min(verified.expiresAt - Math.floor(Date.now() / 1000), 60 * 60)
      );
      const cookieToken = await createFirebaseSessionCookieToken(verified, maxAge);
      setFirebaseSessionCookie(res, cookieToken, maxAge, req);
    }

    // Clear any legacy local session cookie when establishing a Firebase session
    res.cookies.set(SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });

    return res;
  } catch (err) {
    console.error("POST /api/auth/session error:", err);
    return NextResponse.json(
      { error: "Unable to verify session." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

/**
 * DELETE /api/auth/session
 * Invalidates server-side session cookies.
 */
export async function DELETE(req: NextRequest) {
  if (!verifySameOriginForCookieAuth(req)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }
  const res = NextResponse.json(
    { success: true },
    { headers: { "Cache-Control": "no-store" } }
  );
  clearFirebaseSessionCookie(res, req);
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
