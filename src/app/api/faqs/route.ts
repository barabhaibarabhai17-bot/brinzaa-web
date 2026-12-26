import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/apiError";
import { requireAdminUser } from "@/lib/firebaseAuthServer";
import { deleteFaq, listFaqs, saveFaq } from "@/lib/firestoreRepository";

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
      const auth = await requireAdminUser(req);
      if (auth.response) return auth.response;
    }
    const faqs = await listFaqs({ includeInactive });
    return NextResponse.json({ faqs });
  } catch (err) {
    return apiErrorResponse(err, "Unable to load FAQs.", "GET /api/faqs");
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.response || !auth.user) return auth.response!;

  try {
    const body = await req.json();
    const parsed = faqSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid FAQ data" }, { status: 400 });
    }
    const faq = await saveFaq(auth.user, {
      id: parsed.data.id,
      question: parsed.data.question,
      answer: parsed.data.answer,
      sort_order: parsed.data.sort_order ?? 1,
      is_active: parsed.data.is_active ?? true,
    });
    return NextResponse.json({ faq }, { status: 201 });
  } catch (err) {
    return apiErrorResponse(err, "Failed to save FAQ", "POST /api/faqs");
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
      return NextResponse.json({ error: "FAQ id required" }, { status: 400 });
    }
    await deleteFaq(auth.user, id);
    return NextResponse.json({ success: true });
  } catch (err) {
    return apiErrorResponse(err, "Failed to delete FAQ", "DELETE /api/faqs");
  }
}
