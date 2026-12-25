import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getOrderById, getOrderByNumber, updateOrder } from "@/lib/db";
import { getCurrentUser, requireAdmin } from "@/lib/auth";

const patchOrderSchema = z.object({
  order_status: z
    .enum([
      "pending",
      "confirmed",
      "processing",
      "shipped",
      "delivered",
      "cancelled",
    ])
    .optional(),
  payment_status: z.enum(["pending", "paid", "failed", "refunded"]).optional(),
  payment_reference: z.string().max(120).optional(),
  tracking_note: z.string().max(300).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const order =
      id.toUpperCase().startsWith("BRZ-")
        ? await getOrderByNumber(id)
        : await getOrderById(id);

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Admin or order owner can view full details; for guest confirmation screen
    // we return non-sensitive summary if queried by exact order number.
    const user = await getCurrentUser();
    if (
      user?.role === "admin" ||
      (user && order.user_id && order.user_id === user.id)
    ) {
      return NextResponse.json({ order });
    }

    return NextResponse.json({
      order: {
        id: order.id,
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
        items: order.items,
      },
    });
  } catch (err) {
    console.error("GET /api/orders/[id] error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid order update", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await updateOrder(id, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json({ order: updated });
  } catch (err) {
    console.error("PATCH /api/orders/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update order." },
      { status: 500 }
    );
  }
}
