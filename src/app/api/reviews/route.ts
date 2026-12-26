import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/apiError";
import { requireAdminUser } from "@/lib/firebaseAuthServer";
import {
  createPendingReview,
  listAllReviews,
  listApprovedReviews,
} from "@/lib/firestoreRepository";
import {
  checkRateLimit,
  countUrls,
  getClientIp,
  isHoneypotTriggered,
  rateLimitResponse,
} from "@/lib/rateLimit";

const submitReviewSchema = z.object({
  product_id: z.string().min(1).max(128),
  author_name: z.string().min(2, "Please enter your name").max(100),
  city: z.string().max(80).optional().default(""),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().max(160).optional().default(""),
  comment: z
    .string()
    .min(10, "Please share a brief comment (10+ chars)")
    .max(1500),
});

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const includeAll = sp.get("all") === "true";
    const productId = sp.get("productId") || undefined;

    if (includeAll) {
      const auth = await requireAdminUser(req);
      if (auth.response || !auth.user) return auth.response!;
      const all = await listAllReviews(auth.user);
      const reviews = productId
        ? all.filter((r) => r.product_id === productId)
        : all;
      return NextResponse.json(
        { reviews },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const reviews = await listApprovedReviews(productId);
    return NextResponse.json({ reviews });
  } catch (err) {
    return apiErrorResponse(err, "Unable to load reviews.", "GET /api/reviews");
  }
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`reviews:ip:${ip}`, 5, 60 * 60 * 1000);
  if (!limit.allowed) {
    return rateLimitResponse(
      limit.retryAfterSeconds,
      "Too many review submissions. Please try again later."
    );
  }

  try {
    const body = await req.json();
    if (isHoneypotTriggered(body)) {
      return NextResponse.json(
        {
          message:
            "Thank you! Your review has been submitted and will appear once approved by our team.",
        },
        { status: 201 }
      );
    }

    const parsed = submitReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Invalid review submission.",
        },
        { status: 400 }
      );
    }

    if (countUrls(parsed.data.comment) > 2 || countUrls(parsed.data.title) > 1) {
      return NextResponse.json(
        { error: "Reviews cannot include excessive links." },
        { status: 400 }
      );
    }

    const review = await createPendingReview(parsed.data);
    return NextResponse.json(
      {
        review,
        message:
          "Thank you! Your review has been submitted and will appear once approved by our team.",
      },
      { status: 201 }
    );
  } catch (err) {
    return apiErrorResponse(
      err,
      "Could not submit your review.",
      "POST /api/reviews"
    );
  }
}
