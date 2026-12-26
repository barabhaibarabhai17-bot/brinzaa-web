import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth";
import {
  clearFirebaseSessionCookie,
  FIREBASE_SESSION_COOKIE_NAME,
  verifySameOriginForCookieAuth,
} from "@/lib/firebaseAuthServer";

export async function POST(req: NextRequest) {
  const hasCookie =
    req.cookies.has(FIREBASE_SESSION_COOKIE_NAME) ||
    req.cookies.has(SESSION_COOKIE_NAME);

  if (hasCookie && !verifySameOriginForCookieAuth(req)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const isHttps =
    req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() === "https" ||
    req.url.startsWith("https://") ||
    process.env.NODE_ENV === "production";

  const res = NextResponse.json(
    { success: true },
    { headers: { "Cache-Control": "no-store" } }
  );
  clearFirebaseSessionCookie(res, req);
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 0,
  });
  return res;
}
