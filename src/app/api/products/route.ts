import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/apiError";
import { requireAdminUser } from "@/lib/firebaseAuthServer";
import {
  createProduct,
  getCategoryById,
  listCategories,
  listProducts,
} from "@/lib/firestoreRepository";
import { safeUrlSchema } from "@/lib/firestoreSchemas";
import { slugify } from "@/lib/format";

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

const productSchema = z.object({
  name: z.string().min(2).max(160),
  slug: z.string().max(160).optional(),
  category_id: z.string().min(1).max(128),
  short_description: z.string().max(400).default(""),
  description: z.string().max(4000).default(""),
  verified_features: z.array(z.string().max(240)).max(15).default([]),
  is_featured: z.boolean().default(false),
  is_active: z.boolean().default(true),
  image_url: safeUrlSchema.optional(),
  image_alt: z.string().max(240).optional(),
  images: z.array(imageSchema).max(12).optional(),
  variants: z.array(variantSchema).min(1).max(20),
});

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const includeInactive = sp.get("includeInactive") === "true";
    const featuredOnly = sp.get("featured") === "true";
    const categorySlug = sp.get("category") || undefined;
    const search = sp.get("q")?.trim().toLowerCase() || undefined;

    if (includeInactive) {
      const auth = await requireAdminUser(req);
      if (auth.response) return auth.response;
    }

    const [loadedProducts, categories] = await Promise.all([
      listProducts({ includeInactive, featuredOnly, categorySlug }),
      listCategories({ includeInactive }),
    ]);

    const products = search
      ? loadedProducts.filter(
          (p) =>
            p.name.toLowerCase().includes(search) ||
            p.short_description.toLowerCase().includes(search) ||
            (p.category_name || "").toLowerCase().includes(search)
        )
      : loadedProducts;

    return NextResponse.json(
      { products, categories },
      {
        headers: {
          "Cache-Control": includeInactive ? "no-store" : "public, max-age=30",
        },
      }
    );
  } catch (err) {
    return apiErrorResponse(err, "Unable to load products.", "GET /api/products");
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.response || !auth.user) return auth.response!;

  try {
    const body = await req.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid product data", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const category = await getCategoryById(data.category_id);
    const productSlug = data.slug?.trim() || slugify(data.name);

    const trimmedImageUrl = data.image_url?.trim();
    const images =
      data.images && data.images.length > 0
        ? data.images.map((img, i) => ({
            id: img.id || `img-${Date.now()}-${i + 1}`,
            product_id: "pending",
            url: img.url.trim(),
            alt_text: img.alt_text || data.name,
            sort_order: img.sort_order ?? i + 1,
          }))
        : [
            {
              id: `img-${Date.now()}-1`,
              product_id: "pending",
              url: trimmedImageUrl || "/images/brinzaa-packshot.jpg",
              alt_text: data.image_alt || data.name,
              sort_order: 1,
            },
          ];

    const productId = `prod-${Date.now()}`;
    const product = await createProduct(auth.user, {
      id: productId,
      category_id: data.category_id,
      category_name: category?.name || "Washing Powder",
      category_slug: category?.slug || "washing-powder",
      name: data.name.trim(),
      slug: productSlug,
      short_description: data.short_description,
      description: data.description || data.short_description,
      verified_features: data.verified_features,
      is_featured: data.is_featured,
      is_active: data.is_active,
      images: images.map((img) => ({ ...img, product_id: productId })),
      variants: data.variants.map((v, i) => ({
        id: v.id || `var-${Date.now()}-${i + 1}`,
        product_id: productId,
        sku: v.sku.trim(),
        label: v.label.trim(),
        weight_grams: v.weight_grams,
        price_pkr: v.price_pkr,
        compare_at_price_pkr: v.compare_at_price_pkr ?? null,
        stock_quantity: v.stock_quantity,
        is_active: v.is_active ?? true,
      })),
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err, "Failed to create product.", "POST /api/products");
  }
}
