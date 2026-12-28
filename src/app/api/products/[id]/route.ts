import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/apiError";
import { requireAdminUser } from "@/lib/firebaseAuthServer";
import {
  deleteProduct,
  getCategoryById,
  getProductById,
  updateProduct,
} from "@/lib/firestoreRepository";
import { FirestoreServiceError } from "@/lib/firestoreRest";
import { safeUrlSchema } from "@/lib/firestoreSchemas";

const variantSchema = z.object({
  id: z.string().optional(),
  sku: z.string().min(1).max(80),
  label: z.string().min(1).max(80),
  weight_grams: z.coerce.number().min(0).default(0),
  price_pkr: z.coerce.number().positive(),
  compare_at_price_pkr: z.coerce.number().positive().nullable().optional(),
  stock_quantity: z.coerce.number().int().min(0).default(0),
  is_active: z.boolean().optional().default(true),
});

const imageSchema = z.object({
  id: z.string().optional(),
  url: safeUrlSchema.refine((v) => v.trim().length > 0, "Image URL is required."),
  alt_text: z.string().max(240).optional().default(""),
  sort_order: z.coerce.number().optional(),
});

const patchSchema = z.object({
  name: z.string().min(2).max(160).optional(),
  slug: z.string().max(160).optional(),
  category_id: z.string().min(1).max(128).optional(),
  short_description: z.string().max(400).optional(),
  description: z.string().max(4000).optional(),
  verified_features: z.array(z.string().max(240)).max(15).optional(),
  is_featured: z.boolean().optional(),
  is_active: z.boolean().optional(),
  image_url: safeUrlSchema.optional(),
  image_alt: z.string().max(240).optional(),
  images: z.array(imageSchema).max(12).optional(),
  variants: z.array(variantSchema).max(20).optional(),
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
    return apiErrorResponse(err, "Server error", "GET /api/products/[id]");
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
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid product update", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const existing = await getProductById(id);
    if (!existing) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const category = data.category_id
      ? await getCategoryById(data.category_id)
      : null;

    const trimmedImageUrl = data.image_url?.trim();
    const nextImages = data.images
      ? data.images.map((img, i) => ({
          id: img.id || `img-${Date.now()}-${i + 1}`,
          product_id: id,
          url: img.url.trim(),
          alt_text: img.alt_text || data.name || existing.name,
          sort_order: img.sort_order ?? i + 1,
        }))
      : trimmedImageUrl
        ? [
            {
              id: existing.images[0]?.id || `img-${Date.now()}-1`,
              product_id: id,
              url: trimmedImageUrl,
              alt_text: data.image_alt || data.name || existing.name,
              sort_order: 1,
            },
            ...existing.images.slice(1),
          ]
        : undefined;

    const nextVariants = data.variants
      ? data.variants.map((v, i) => ({
          id: v.id || `var-${Date.now()}-${i + 1}`,
          product_id: id,
          sku: v.sku.trim(),
          label: v.label.trim(),
          weight_grams: v.weight_grams,
          price_pkr: v.price_pkr,
          compare_at_price_pkr: v.compare_at_price_pkr ?? null,
          stock_quantity: v.stock_quantity,
          is_active: v.is_active ?? true,
        }))
      : undefined;

    const updated = await updateProduct(auth.user, id, {
      ...(data.name !== undefined ? { name: data.name.trim() } : {}),
      ...(data.slug !== undefined ? { slug: data.slug.trim() } : {}),
      ...(data.category_id !== undefined
        ? {
            category_id: data.category_id,
            ...(category
              ? { category_name: category.name, category_slug: category.slug }
              : {}),
          }
        : {}),
      ...(data.short_description !== undefined
        ? { short_description: data.short_description }
        : {}),
      ...(data.description !== undefined
        ? { description: data.description }
        : {}),
      ...(data.verified_features !== undefined
        ? { verified_features: data.verified_features }
        : {}),
      ...(data.is_featured !== undefined
        ? { is_featured: data.is_featured }
        : {}),
      ...(data.is_active !== undefined ? { is_active: data.is_active } : {}),
      ...(nextImages ? { images: nextImages } : {}),
      ...(nextVariants ? { variants: nextVariants } : {}),
    });

    return NextResponse.json({ product: updated });
  } catch (err) {
    if (err instanceof FirestoreServiceError && err.code === "NOT_FOUND") {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    return apiErrorResponse(
      err,
      "Failed to update product.",
      "PATCH /api/products/[id]"
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser(req);
  if (auth.response || !auth.user) return auth.response!;

  try {
    const { id } = await context.params;
    const existing = await getProductById(id);
    if (!existing) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    await deleteProduct(auth.user, id);
    return NextResponse.json({ success: true });
  } catch (err) {
    return apiErrorResponse(
      err,
      "Failed to delete product.",
      "DELETE /api/products/[id]"
    );
  }
}
