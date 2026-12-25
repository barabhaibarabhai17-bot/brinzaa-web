import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { deleteFaq, getFaqs, saveFaq } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

const faqSchema = z.object({
  id: z.string().optional(),
  question: z.string().min(4).max(300),
  answer: z.string().min(4).max(2000),
  sort_order: z.coerce.number().int().min(0).optional(),
  is_active: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const includeInactive = req.nextUrl.searchParams.get("all") === "true";
    if (includeInactive) {
      const admin = await requireAdmin();
      if (!admin) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }
    const faqs = await getFaqs(includeInactive);
    return NextResponse.json({ faqs });
  } catch (err) {
    console.error("GET /api/faqs error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();
    const parsed = faqSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid FAQ data" }, { status: 400 });
    }
    const faq = await saveFaq(parsed.data);
    return NextResponse.json({ faq }, { status: 201 });
  } catch (err) {
    console.error("POST /api/faqs error:", err);
    return NextResponse.json({ error: "Failed to save FAQ" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  return POST(req);
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "FAQ id required" }, { status: 400 });
    }
    const ok = await deleteFaq(id);
    return NextResponse.json({ success: ok });
  } catch (err) {
    console.error("DELETE /api/faqs error:", err);
    return NextResponse.json({ error: "Failed to delete FAQ" }, { status: 500 });
  }
}
