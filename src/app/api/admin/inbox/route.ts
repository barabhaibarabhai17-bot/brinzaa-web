import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  deleteContactMessage,
  getContactMessages,
  getNewsletterSubscribers,
} from "@/lib/db";

export async function GET() {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const [messages, subscribers] = await Promise.all([
      getContactMessages(),
      getNewsletterSubscribers(),
    ]);
    return NextResponse.json({ messages, subscribers });
  } catch (err) {
    console.error("GET /api/admin/inbox error:", err);
    return NextResponse.json(
      { error: "Unable to load inbox." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Message ID required" }, { status: 400 });
    }
    const ok = await deleteContactMessage(id);
    if (!ok) {
      return NextResponse.json({ error: "Message not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/admin/inbox error:", err);
    return NextResponse.json(
      { error: "Unable to delete message." },
      { status: 500 }
    );
  }
}
