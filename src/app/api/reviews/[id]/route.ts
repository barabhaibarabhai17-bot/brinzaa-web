import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/apiError";
import { requireAdminUser } from "@/lib/firebaseAuthServer";
import { deleteReview, updateReviewStatus } from "@/lib/firestoreRepository";
import { FirestoreServiceError } from "@/lib/firestoreRest";

const statusSchema = z.object({
  status: z.enum(["pending", "approved", "rejected"]),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser(req);
  if (auth.response || !auth.user) return auth.response!;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = statusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    await updateReviewStatus(auth.user, id, parsed.data.status);
    return NextResponse.json({ review: { id, status: parsed.data.status } });
  } catch (err) {
    if (err instanceof FirestoreServiceError && err.code === "NOT_FOUND") {
      return NextResponse.json({ error: "Review not found" }, { status: 404 });
    }
    return apiErrorResponse(err, "Server error", "PATCH /api/reviews/[id]");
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
    await deleteReview(auth.user, id);
    return NextResponse.json({ success: true });
  } catch (err) {
    return apiErrorResponse(err, "Server error", "DELETE /api/reviews/[id]");
  }
}
