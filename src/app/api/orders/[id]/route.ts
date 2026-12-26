import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/apiError";
import {
  getVerifiedRequestUser,
  requireAdminUser,
} from "@/lib/firebaseAuthServer";
import {
  getOrderById,
  getOrderByNumber,
  trackOrder,
  updateOrderAtomic,
} from "@/lib/firestoreRepository";
import { orderUpdatePatchSchema } from "@/lib/firestoreSchemas";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getVerifiedRequestUser(req);

    // Authenticated admin or order owner gets full order record
    if (user) {
      const order = id.toUpperCase().startsWith("BRZ-")
        ? await getOrderByNumber(user, id)
        : await getOrderById(user, id);
      if (!order) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 });
      }
      return NextResponse.json(
        { order },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    // Guest lookup requires exact order number + matching phone capability key
    const phone = req.nextUrl.searchParams.get("phone")?.trim() || "";
    if (!phone || !id.toUpperCase().startsWith("BRZ-")) {
      return NextResponse.json(
        { error: "Authentication or matching mobile number required." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    const summary = await trackOrder(id, phone);
    if (!summary) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json(
      { order: summary },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return apiErrorResponse(err, "Unable to load order.", "GET /api/orders/[id]");
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser(req);
  if (auth.response || !auth.user) return auth.response!;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = orderUpdatePatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid order update", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await updateOrderAtomic(auth.user, id, parsed.data);
    return NextResponse.json(
      { order: updated },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return apiErrorResponse(
      err,
      "Failed to update order.",
      "PATCH /api/orders/[id]"
    );
  }
}
