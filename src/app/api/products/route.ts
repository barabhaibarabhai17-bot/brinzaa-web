import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createProduct, getCategories, getProducts } from "@/lib/db";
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

const productSchema = z.object({
  name: z.string().min(2).max(160),
  slug: z.string().optional(),
  category_id: z.string().min(1),
  short_description: z.string().max(400).default(""),
  description: z.string().max(4000).default(""),
  verified_features: z.array(z.string()).default([]),
  is_featured: z.boolean().default(false),
  is_active: z.boolean().default(true),
  image_url: z.string().default("/images/brinzaa-packshot.jpg"),
  image_alt: z.string().default(""),
  variants: z.array(variantSchema).min(1),
});

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const includeInactive = sp.get("includeInactive") === "true";
    const featuredOnly = sp.get("featured") === "true";
    const categorySlug = sp.get("category") || undefined;
    const search = sp.get("q") || undefined;

    if (includeInactive) {
      const admin = await requireAdmin();
      if (!admin) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    const [products, categories] = await Promise.all([
      getProducts({ includeInactive, featuredOnly, categorySlug, search }),
      getCategories(includeInactive),
    ]);

    return NextResponse.json({ products, categories });
  } catch (err) {
    console.error("GET /api/products error:", err);
    return NextResponse.json(
      { error: "Unable to load products." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid product data", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const product = await createProduct(parsed.data);
    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    console.error("POST /api/products error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create product." },
      { status: 500 }
    );
  }
}
