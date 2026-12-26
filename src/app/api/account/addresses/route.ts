import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/apiError";
import { requireAuthenticatedUser } from "@/lib/firebaseAuthServer";
import {
  addUserAddress,
  deleteUserAddress,
  listUserAddresses,
} from "@/lib/firestoreRepository";

const addressSchema = z.object({
  label: z.string().min(1).max(60).default("Home"),
  full_name: z.string().min(2).max(120),
  phone: z.string().min(8).max(30),
  province: z.string().min(2).max(80),
  city: z.string().min(2).max(80),
  address_line: z.string().min(5).max(400),
  postal_code: z.string().max(20).optional().default(""),
  is_default: z.boolean().optional().default(false),
});

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.response || !auth.user) return auth.response!;

  try {
    const addresses = await listUserAddresses(auth.user, auth.user.uid);
    return NextResponse.json(
      { addresses },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return apiErrorResponse(
      err,
      "Unable to load saved addresses.",
      "GET /api/account/addresses"
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.response || !auth.user) return auth.response!;

  try {
    const body = await req.json();
    const parsed = addressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid address" },
        { status: 400 }
      );
    }
    const address = await addUserAddress(auth.user, auth.user.uid, parsed.data);
    return NextResponse.json(
      { address },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return apiErrorResponse(
      err,
      "Unable to save address.",
      "POST /api/account/addresses"
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuthenticatedUser(req);
  if (auth.response || !auth.user) return auth.response!;

  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json(
        { error: "Address id required" },
        { status: 400 }
      );
    }
    await deleteUserAddress(auth.user, auth.user.uid, id);
    return NextResponse.json(
      { success: true },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return apiErrorResponse(
      err,
      "Unable to delete address.",
      "DELETE /api/account/addresses"
    );
  }
}
