import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { saveContactMessage } from "@/lib/db";

const contactSchema = z.object({
  name: z.string().min(2, "Please enter your name").max(120),
  email: z.string().email("Please enter a valid email"),
  phone: z.string().max(40).optional().default(""),
  subject: z.string().max(160).optional().default(""),
  message: z.string().min(10, "Please include a message (10+ characters)").max(2000),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid form details." },
        { status: 400 }
      );
    }
    const saved = await saveContactMessage(parsed.data);
    return NextResponse.json(
      {
        message:
          "Thank you for contacting BRINZAA. Our customer support team has received your inquiry.",
        id: saved.id,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/contact error:", err);
    return NextResponse.json(
      { error: "Could not send message. Please try again." },
      { status: 500 }
    );
  }
}
