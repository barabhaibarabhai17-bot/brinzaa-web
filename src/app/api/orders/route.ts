import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createOrder, getOrders } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

const createOrderSchema = z.object({
  customer_name: z.string().min(2, "Full name is required").max(120),
  customer_phone: z
    .string()
    .min(10, "Enter a valid Pakistani mobile number")
    .max(20),
  customer_email: z.string().email().optional().or(z.literal("")),
  province: z.string().min(2, "Select a province"),
  city: z.string().min(2, "City is required").max(80),
  address_line: z.string().min(8, "Complete delivery address is required").max(400),
  postal_code: z.string().max(20).optional().default(""),
  order_notes: z.string().max(500).optional().default(""),
  payment_method: z.enum([
    "cod",
    "jazzcash",
    "easypaisa",
    "bank_transfer",
    "online",
  ]),
  payment_reference: z.string().max(120).optional().default(""),
  items: z
    .array(
      z.object({
        product_id: z.string().min(1),
        variant_id: z.string().min(1),
        quantity: z.coerce.number().int().min(1).max(100),
      })
    )
    .min(1, "Your cart is empty"),
});

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const orders =
      user.role === "admin" ? await getOrders() : await getOrders(user.id);
    return NextResponse.json({ orders });
  } catch (err) {
    console.error("GET /api/orders error:", err);
    return NextResponse.json(
      { error: "Unable to load orders." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Please check the checkout form details.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const user = await getCurrentUser();
    const order = await createOrder({
      ...parsed.data,
      user_id: user?.id || null,
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    console.error("POST /api/orders error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not place your order. Please try again.",
      },
      { status: 400 }
    );
  }
}
