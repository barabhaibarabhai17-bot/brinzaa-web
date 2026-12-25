import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getOrderByNumber } from "@/lib/db";
import {
  getPaymentGatewayStatus,
  initiateOnlinePayment,
} from "@/lib/payments/gateway";

const initiateSchema = z.object({
  order_number: z.string().min(4),
});

export async function GET() {
  return NextResponse.json(getPaymentGatewayStatus());
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = initiateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Valid order_number is required." },
        { status: 400 }
      );
    }

    const order = await getOrderByNumber(parsed.data.order_number);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const result = await initiateOnlinePayment(order);
    return NextResponse.json(result, {
      status: result.configured ? (result.success ? 200 : 502) : 503,
    });
  } catch (err) {
    console.error("POST /api/payments/initiate error:", err);
    return NextResponse.json(
      { error: "Unable to initiate online payment." },
      { status: 500 }
    );
  }
}
