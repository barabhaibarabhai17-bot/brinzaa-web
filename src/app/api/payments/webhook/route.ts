import { NextRequest, NextResponse } from "next/server";
import { getOrderByNumber, updateOrder } from "@/lib/db";
import { verifyWebhookSignature } from "@/lib/payments/gateway";

/**
 * Server-side webhook handler for Pakistani payment gateways.
 * Strictly validates HMAC-SHA256 signature before marking any order paid.
 */
export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-gateway-signature");

    if (!verifyWebhookSignature(rawBody, signature)) {
      return NextResponse.json(
        { error: "Invalid or missing webhook signature." },
        { status: 401 }
      );
    }

    const payload = JSON.parse(rawBody) as {
      order_number?: string;
      status?: "paid" | "failed" | "refunded";
      reference?: string;
    };

    if (!payload.order_number || !payload.status) {
      return NextResponse.json(
        { error: "Missing order_number or status." },
        { status: 400 }
      );
    }

    const order = await getOrderByNumber(payload.order_number);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const nextOrderStatus =
      payload.status === "paid" && order.order_status === "pending"
        ? "confirmed"
        : order.order_status;

    const updated = await updateOrder(order.id, {
      payment_status: payload.status,
      payment_reference: payload.reference || order.payment_reference,
      order_status: nextOrderStatus,
    });

    return NextResponse.json({ received: true, order: updated });
  } catch (err) {
    console.error("POST /api/payments/webhook error:", err);
    return NextResponse.json(
      { error: "Webhook processing failed." },
      { status: 500 }
    );
  }
}
