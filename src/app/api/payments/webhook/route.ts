import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/apiError";
import { applyVerifiedPaymentWebhookAtomic } from "@/lib/firestoreRepository";
import { hasServiceAccountConfigured } from "@/lib/firestoreRest";
import { verifyWebhookSignature } from "@/lib/payments/gateway";

const webhookSchema = z.object({
  order_number: z.string().min(4).max(40),
  status: z.enum(["paid", "failed", "refunded"]),
  reference: z.string().max(120).optional(),
});

/**
 * Server-side webhook handler for Pakistani payment gateways.
 * Disabled (503) until privileged service-account credentials are configured.
 * Validates Web Crypto HMAC-SHA256 signature before applying idempotent Firestore updates.
 */
export async function POST(req: NextRequest) {
  if (!hasServiceAccountConfigured()) {
    return NextResponse.json(
      {
        error:
          "Payment webhooks are disabled until privileged server credentials are configured.",
        code: "PAYMENT_WEBHOOK_DISABLED",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-gateway-signature");

    if (!(await verifyWebhookSignature(rawBody, signature))) {
      return NextResponse.json(
        { error: "Invalid or missing webhook signature." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    const parsed = webhookSchema.safeParse(JSON.parse(rawBody));
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Missing or invalid order_number or status." },
        { status: 400 }
      );
    }

    const updated = await applyVerifiedPaymentWebhookAtomic(
      parsed.data.order_number,
      parsed.data.status,
      parsed.data.reference
    );
    if (!updated) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    return NextResponse.json(
      { received: true, order: updated },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return apiErrorResponse(
      err,
      "Webhook processing failed.",
      "POST /api/payments/webhook"
    );
  }
}
