import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/apiError";
import { getVerifiedRequestUser } from "@/lib/firebaseAuthServer";
import { getOrderByNumber, trackOrder } from "@/lib/firestoreRepository";
import {
  getPaymentGatewayStatus,
  initiateOnlinePayment,
} from "@/lib/payments/gateway";

const initiateSchema = z.object({
  order_number: z.string().min(4).max(40),
  phone: z.string().min(7).max(30).optional(),
});

export async function GET() {
  return NextResponse.json(getPaymentGatewayStatus(), {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(req: NextRequest) {
  try {
    const status = getPaymentGatewayStatus();
    if (!status.configured) {
      return NextResponse.json(
        { success: false, configured: false, error: status.message },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    const body = await req.json();
    const parsed = initiateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Valid order_number is required." },
        { status: 400 }
      );
    }

    const user = await getVerifiedRequestUser(req);
    let orderSummary: {
      order_number: string;
      total_pkr: number;
      payment_method: "cod" | "jazzcash" | "easypaisa" | "bank_transfer" | "online";
    } | null = null;

    if (user) {
      orderSummary = await getOrderByNumber(user, parsed.data.order_number);
    } else if (parsed.data.phone) {
      orderSummary = await trackOrder(parsed.data.order_number, parsed.data.phone);
    } else {
      return NextResponse.json(
        { error: "Authentication or matching mobile number required." },
        { status: 401 }
      );
    }

    if (!orderSummary) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const result = await initiateOnlinePayment(orderSummary);
    return NextResponse.json(result, {
      status: result.configured ? (result.success ? 200 : 502) : 503,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return apiErrorResponse(
      err,
      "Unable to initiate online payment.",
      "POST /api/payments/initiate"
    );
  }
}
