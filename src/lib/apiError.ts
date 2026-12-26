import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { FirestoreServiceError } from "./firestoreRest";

/**
 * Translates repository, validation, and Firebase connectivity errors into
 * clear HTTP JSON responses. Never silently falls back to local JSON or mock data.
 */
export function apiErrorResponse(
  err: unknown,
  fallbackMessage = "An unexpected server error occurred.",
  context?: string
): NextResponse {
  if (err instanceof FirestoreServiceError) {
    if (err.code === "CONFIG_MISSING") {
      return NextResponse.json(
        {
          error:
            "Firebase database credentials are not configured on this server. Set FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY to enable persistent storage.",
          code: "FIREBASE_NOT_CONFIGURED",
        },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (err.code === "QUOTA_EXCEEDED") {
      return NextResponse.json(
        {
          error: "Database quota temporarily exceeded. Please try again later.",
          code: "FIREBASE_QUOTA_EXCEEDED",
        },
        { status: 429, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        error: err.message || fallbackMessage,
        code: err.code,
      },
      { status: err.status || 500, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (err instanceof ZodError) {
    return NextResponse.json(
      {
        error: err.issues[0]?.message || "Invalid request payload.",
        details: err.flatten(),
      },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (context) {
    console.error(`${context} error:`, err instanceof Error ? err.message : err);
  }
  return NextResponse.json(
    { error: fallbackMessage },
    { status: 500, headers: { "Cache-Control": "no-store" } }
  );
}
