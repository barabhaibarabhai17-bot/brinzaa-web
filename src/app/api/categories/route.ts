import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/apiError";
import { requireAdminUser } from "@/lib/firebaseAuthServer";
import {
  deleteCategory,
  listCategories,
  saveCategory,
} from "@/lib/firestoreRepository";
import { slugify } from "@/lib/format";

const categorySchema = z.object({
  id: z.string().min(1).max(128).optional(),
  name: z.string().min(1).max(80),
  slug: z.string().max(80).optional(),
  description: z.string().max(400).optional().default(""),
  is_active: z.boolean().optional().default(true),
  sort_order: z.coerce.number().int().min(0).optional().default(1),
});

export async function GET(req: NextRequest) {
  try {
    const includeInactive = req.nextUrl.searchParams.get("all") === "true";
    if (includeInactive) {
      const auth = await requireAdminUser(req);
      if (auth.response) return auth.response;
    }
    const categories = await listCategories({ includeInactive });
    return NextResponse.json({ categories });
  } catch (err) {
    return apiErrorResponse(
      err,
      "Unable to load categories.",
      "GET /api/categories"
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.response || !auth.user) return auth.response!;

  try {
    const body = await req.json();
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid category data.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const slug = parsed.data.slug?.trim() || slugify(parsed.data.name);
    const id = parsed.data.id?.trim() || `cat-${slug}`;
    const category = await saveCategory(auth.user, {
      id,
      name: parsed.data.name.trim(),
      slug,
      description: parsed.data.description,
      is_active: parsed.data.is_active,
      sort_order: parsed.data.sort_order,
    });
    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(
      err,
      "Failed to save category.",
      "POST /api/categories"
    );
  }
}

export async function PATCH(req: NextRequest) {
  return POST(req);
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.response || !auth.user) return auth.response!;

  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json(
        { error: "Category id required." },
        { status: 400 }
      );
    }
    await deleteCategory(auth.user, id);
    return NextResponse.json({ success: true });
  } catch (err) {
    return apiErrorResponse(
      err,
      "Failed to delete category.",
      "DELETE /api/categories"
    );
  }
}
