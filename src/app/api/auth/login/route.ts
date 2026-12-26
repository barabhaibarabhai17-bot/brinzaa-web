import { NextResponse } from "next/server";

/**
 * Legacy password login endpoint retired in Phase 3.
 * Authentication now runs exclusively through Firebase Authentication; exchange
 * the verified Firebase ID token via POST /api/auth/session.
 */
export async function POST() {
  return NextResponse.json(
    {
      error:
        "Please sign in using Firebase Authentication (Google or Email/Password). Use POST /api/auth/session to establish a server session.",
      code: "FIREBASE_AUTH_REQUIRED",
    },
    { status: 410, headers: { "Cache-Control": "no-store" } }
  );
}
