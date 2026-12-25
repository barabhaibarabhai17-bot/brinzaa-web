import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createReview, getReviews } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

const submitReviewSchema = z.object({
  product_id: z.string().min(1),
  author_name: z.string().min(2, "Please enter your name").max(80),
  city: z.string().max(60).optional().default(""),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().max(120).optional().default(""),
  comment: z.string().min(10, "Please share a brief comment (10+ chars)").max(1000),
});

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const includeAll = sp.get("all") === "true";
    const productId = sp.get("productId") || undefined;

    if (includeAll) {
      const admin = await requireAdmin();
      if (!admin) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const reviews = await getReviews({ productId });
      return NextResponse.json({ reviews });
    }

    const reviews = await getReviews({ status: "approved", productId });
    return NextResponse.json({ reviews });
  } catch (err) {
    console.error("GET /api/reviews error:", err);
    return NextResponse.json(
      { error: "Unable to load reviews." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = submitReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid review submission." },
        { status: 400 }
      );
    }

    const review = await createReview(parsed.data);
    return NextResponse.json(
      {
        review,
        message:
          "Thank you! Your review has been submitted and will appear once approved by our team.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/reviews error:", err);
    return NextResponse.json(
      { error: "Could not submit your review." },
      { status: 500 }
    );
  }
}
