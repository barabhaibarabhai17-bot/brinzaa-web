import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { trackOrder } from "@/lib/db";

const trackSchema = z.object({
  order_number: z.string().min(4),
  phone: z.string().min(7),
});

export async function POST(req: NextRequest) {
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

    return NextResponse.json({
      order: {
        order_number: order.order_number,
        order_status: order.order_status,
        payment_method: order.payment_method,
        payment_status: order.payment_status,
        city: order.city,
        province: order.province,
        subtotal_pkr: order.subtotal_pkr,
        shipping_pkr: order.shipping_pkr,
        total_pkr: order.total_pkr,
        tracking_note: order.tracking_note,
        created_at: order.created_at,
        updated_at: order.updated_at,
        items: order.items,
      },
    });
  } catch (err) {
    console.error("POST /api/orders/track error:", err);
    return NextResponse.json(
      { error: "Unable to check order status." },
      { status: 500 }
    );
  }
}
