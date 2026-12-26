import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/apiError";
import {
  getVerifiedRequestUser,
  requireAuthenticatedUser,
} from "@/lib/firebaseAuthServer";
import {
  createOrderAtomic,
  listOrders,
  listOrdersForUser,
} from "@/lib/firestoreRepository";
import { createOrderInputSchema } from "@/lib/firestoreSchemas";
import { normalizePakistanPhone } from "@/lib/format";
import {
  checkRateLimit,
  getClientIp,
  isHoneypotTriggered,
  rateLimitResponse,
} from "@/lib/rateLimit";
import { createOrderConfirmationToken } from "@/lib/storefrontData";

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.response || !auth.user) return auth.response!;

  try {
    const orders =
      auth.user.role === "admin"
        ? await listOrders(auth.user)
        : await listOrdersForUser(auth.user);
    return NextResponse.json(
      { orders },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return apiErrorResponse(err, "Unable to load orders.", "GET /api/orders");
  }
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const ipLimit = checkRateLimit(`orders:ip:${ip}`, 5, 10 * 60 * 1000);
  if (!ipLimit.allowed) {
    return rateLimitResponse(
      ipLimit.retryAfterSeconds,
      "Too many order attempts. Please wait a few minutes before trying again."
    );
  }

  try {
    const body = await req.json();
    if (isHoneypotTriggered(body)) {
      return NextResponse.json(
        { error: "Unable to process order." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const parsed = createOrderInputSchema.safeParse(body);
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

    const normalizedPhone = normalizePakistanPhone(parsed.data.customer_phone)
      .replace(/[^0-9]/g, "");
    if (normalizedPhone.length >= 10) {
      const phoneLimit = checkRateLimit(
        `orders:phone:${normalizedPhone}`,
        3,
        15 * 60 * 1000
      );
      if (!phoneLimit.allowed) {
        return rateLimitResponse(
          phoneLimit.retryAfterSeconds,
          "Too many recent orders for this mobile number. Please contact support if you need help."
        );
      }
    }

    // Optional verified user link (guest checkout remains fully supported)
    const user = await getVerifiedRequestUser(req);
    const order = await createOrderAtomic(parsed.data, user);
    const confirmation_token = await createOrderConfirmationToken(
      order.order_number,
      parsed.data.customer_phone
    );

    return NextResponse.json(
      {
        order,
        ...(confirmation_token ? { confirmation_token } : {}),
      },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return apiErrorResponse(
      err,
      "Could not place your order. Please try again.",
      "POST /api/orders"
    );
  }
}
