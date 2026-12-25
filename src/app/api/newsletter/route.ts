import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { subscribeNewsletter } from "@/lib/db";

const newsletterSchema = z.object({
  email: z.string().email("Please enter a valid email address."),
  consent: z.literal(true, {
    errorMap: () => ({
      message: "Please agree to the Privacy Policy before subscribing.",
    }),
  }),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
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
    console.error("POST /api/newsletter error:", err);
    return NextResponse.json(
      { error: "Subscription failed. Please try again." },
      { status: 500 }
    );
  }
}
