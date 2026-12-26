import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/apiError";
import { subscribeNewsletter } from "@/lib/firestoreRepository";
import {
  checkRateLimit,
  getClientIp,
  isHoneypotTriggered,
  rateLimitResponse,
} from "@/lib/rateLimit";

const newsletterSchema = z.object({
  email: z.string().email("Please enter a valid email address.").max(160),
  consent: z.literal(true, {
    errorMap: () => ({
      message: "Please agree to the Privacy Policy before subscribing.",
    }),
  }),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`newsletter:ip:${ip}`, 5, 30 * 60 * 1000);
  if (!limit.allowed) {
    return rateLimitResponse(
      limit.retryAfterSeconds,
      "Too many subscription attempts. Please try again later."
    );
  }

  try {
    const body = await req.json();
    if (isHoneypotTriggered(body)) {
      return NextResponse.json({
        success: true,
        message: "Thank you for subscribing to BRINZAA updates.",
      });
    }

    const parsed = newsletterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid submission." },
        { status: 400 }
      );
    }
    await subscribeNewsletter(parsed.data.email);
    return NextResponse.json({
      success: true,
      message: "Thank you for subscribing to BRINZAA updates.",
    });
  } catch (err) {
    return apiErrorResponse(
      err,
      "Subscription failed. Please try again.",
      "POST /api/newsletter"
    );
  }
}
