import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  addSavedAddress,
  deleteSavedAddress,
  getSavedAddresses,
} from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

const addressSchema = z.object({
  label: z.string().min(1).max(40).default("Home"),
  full_name: z.string().min(2).max(120),
  phone: z.string().min(10).max(25),
  province: z.string().min(2),
  city: z.string().min(2).max(80),
  address_line: z.string().min(6).max(400),
  postal_code: z.string().max(20).optional().default(""),
  is_default: z.boolean().optional().default(false),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const addresses = await getSavedAddresses(user.id);
  return NextResponse.json({ addresses });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();
  const parsed = addressSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid address" },
      { status: 400 }
    );
  }
  const address = await addSavedAddress(user.id, parsed.data);
  return NextResponse.json({ address }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Address id required" }, { status: 400 });
  }
  const ok = await deleteSavedAddress(user.id, id);
  return NextResponse.json({ success: ok });
}
