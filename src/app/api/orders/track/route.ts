import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/apiError";
import { trackOrder } from "@/lib/firestoreRepository";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rateLimit";

const trackSchema = z.object({
  order_number: z.string().min(4).max(40),
  phone: z.string().min(7).max(30),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`track:ip:${ip}`, 15, 10 * 60 * 1000);
  if (!limit.allowed) {
    return rateLimitResponse(
      limit.retryAfterSeconds,
      "Too many tracking attempts. Please try again in a few minutes."
    );
  }

  try {
    const body = await req.json();
    const parsed = trackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter both your order number and mobile number." },
        { status: 400 }
      );
    }

    const order = await trackOrder(
      parsed.data.order_number,
      parsed.data.phone
    );
    if (!order) {
      return NextResponse.json(
        {
          error:
            "No matching order found. Please verify your order number and mobile number.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        order: {
          order_number: order.order_number,
          order_status: order.order_status,
          payment_method: order.payment_method,
          payment_status: order.payment_status,
          payment_reference: order.payment_reference || "",
          city: order.city,
          province: order.province,
          subtotal_pkr: order.subtotal_pkr,
          shipping_pkr: order.shipping_pkr,
          total_pkr: order.total_pkr,
          tracking_note: order.tracking_note,
          created_at: order.created_at,
          items: order.items,
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return apiErrorResponse(
      err,
      "Unable to check order status.",
      "POST /api/orders/track"
    );
  }
}
