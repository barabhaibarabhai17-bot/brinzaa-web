import { NextRequest, NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/apiError";
import { requireAdminUser } from "@/lib/firebaseAuthServer";
import {
  deleteContactMessage,
  listContactMessages,
  listNewsletterSubscribers,
} from "@/lib/firestoreRepository";

export async function GET(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.response || !auth.user) return auth.response!;

  try {
    const [messages, subscribers] = await Promise.all([
      listContactMessages(auth.user),
      listNewsletterSubscribers(auth.user),
    ]);
    return NextResponse.json(
      { messages, subscribers },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return apiErrorResponse(
      err,
      "Unable to load inbox.",
      "GET /api/admin/inbox"
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.response || !auth.user) return auth.response!;

  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json(
        { error: "Message ID required" },
        { status: 400 }
      );
    }
    await deleteContactMessage(auth.user, id);
    return NextResponse.json({ success: true });
  } catch (err) {
    return apiErrorResponse(
      err,
      "Unable to delete message.",
      "DELETE /api/admin/inbox"
    );
  }
}
