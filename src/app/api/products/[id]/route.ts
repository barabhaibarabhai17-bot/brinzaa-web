import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { deleteProduct, getProductById, updateProduct } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

const variantSchema = z.object({
  id: z.string().optional(),
  sku: z.string().min(1),
  label: z.string().min(1),
  weight_grams: z.coerce.number().min(0).default(0),
  price_pkr: z.coerce.number().positive(),
  compare_at_price_pkr: z.coerce.number().positive().nullable().optional(),
  stock_quantity: z.coerce.number().int().min(0).default(0),
  is_active: z.boolean().optional().default(true),
});

const patchSchema = z.object({
  name: z.string().min(2).max(160).optional(),
  slug: z.string().optional(),
  category_id: z.string().optional(),
  short_description: z.string().max(400).optional(),
  description: z.string().max(4000).optional(),
  verified_features: z.array(z.string()).optional(),
  is_featured: z.boolean().optional(),
  is_active: z.boolean().optional(),
  image_url: z.string().optional(),
  image_alt: z.string().optional(),
  variants: z.array(variantSchema).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const product = await getProductById(id);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    return NextResponse.json({ product });
  } catch (err) {
    console.error("GET /api/products/[id] error:", err);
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
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid product update", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await updateProduct(id, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    return NextResponse.json({ product: updated });
  } catch (err) {
    console.error("PATCH /api/products/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update product." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id } = await context.params;
    const ok = await deleteProduct(id);
    if (!ok) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/products/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to delete product." },
      { status: 500 }
    );
  }
}
