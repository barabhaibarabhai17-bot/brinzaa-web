import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/apiError";
import { createContactMessage } from "@/lib/firestoreRepository";
import {
  checkRateLimit,
  countUrls,
  getClientIp,
  isHoneypotTriggered,
  rateLimitResponse,
} from "@/lib/rateLimit";

const contactSchema = z.object({
  name: z.string().min(2, "Please enter your name").max(120),
  email: z.string().email("Please enter a valid email").max(160),
  phone: z.string().max(40).optional().default(""),
  subject: z.string().max(160).optional().default(""),
  message: z
    .string()
    .min(10, "Please include a message (10+ characters)")
    .max(2000),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`contact:ip:${ip}`, 5, 30 * 60 * 1000);
  if (!limit.allowed) {
    return rateLimitResponse(
      limit.retryAfterSeconds,
      "Too many messages sent. Please wait before submitting again."
    );
  }

  try {
    const body = await req.json();
    if (isHoneypotTriggered(body)) {
      return NextResponse.json(
        {
          message:
            "Thank you for contacting BRINZAA. Our customer support team has received your inquiry.",
        },
        { status: 201 }
      );
    }

    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid form details." },
        { status: 400 }
      );
    }

    if (countUrls(parsed.data.message) > 2) {
      return NextResponse.json(
        { error: "Please limit links included in your message." },
        { status: 400 }
      );
    }

    const saved = await createContactMessage(parsed.data);
    return NextResponse.json(
      {
        message:
          "Thank you for contacting BRINZAA. Our customer support team has received your inquiry.",
        id: saved.id,
      },
      { status: 201 }
    );
  } catch (err) {
    return apiErrorResponse(
      err,
      "Could not send message. Please try again.",
      "POST /api/contact"
    );
  }
}
