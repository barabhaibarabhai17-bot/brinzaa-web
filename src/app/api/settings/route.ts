import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/apiError";
import { requireAdminUser } from "@/lib/firebaseAuthServer";
import {
  getSiteSettingsWithFallback,
  updateSiteSettings,
} from "@/lib/firestoreRepository";

const settingsSchema = z.object({
  announcement_text: z.string().max(300).optional(),
  announcement_enabled: z.boolean().optional(),
  hero_headline: z.string().max(160).optional(),
  hero_subtext: z.string().max(400).optional(),
  about_headline: z.string().max(160).optional(),
  about_body: z.string().max(3000).optional(),
  contact_email: z.string().max(160).optional(),
  contact_phone: z.string().max(60).optional(),
  contact_address: z.string().max(400).optional(),
  instagram_url: z.string().max(300).optional(),
  facebook_url: z.string().max(300).optional(),
  whatsapp_number: z.string().max(40).optional(),
  shipping_fee_pkr: z.coerce.number().min(0).optional(),
  free_shipping_threshold_pkr: z.coerce.number().min(0).optional(),
  theme_preset: z
    .enum(["signature-blue", "aqua-teal", "royal-indigo", "crisp-slate"])
    .optional(),
  jazzcash_enabled: z.boolean().optional(),
  jazzcash_title: z.string().max(120).optional(),
  jazzcash_number: z.string().max(40).optional(),
  easypaisa_enabled: z.boolean().optional(),
  easypaisa_title: z.string().max(120).optional(),
  easypaisa_number: z.string().max(40).optional(),
  bank_enabled: z.boolean().optional(),
  bank_name: z.string().max(120).optional(),
  bank_title: z.string().max(120).optional(),
  bank_account: z.string().max(60).optional(),
  bank_iban: z.string().max(60).optional(),
});

export async function GET() {
  try {
    const settings = await getSiteSettingsWithFallback();
    return NextResponse.json(
      { settings },
      { headers: { "Cache-Control": "public, max-age=30" } }
    );
  } catch (err) {
    return apiErrorResponse(err, "Unable to load settings.", "GET /api/settings");
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.response || !auth.user) return auth.response!;

  try {
    const body = await req.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid settings data", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const settings = await updateSiteSettings(auth.user, parsed.data);
    return NextResponse.json({ settings });
  } catch (err) {
    return apiErrorResponse(
      err,
      "Failed to save settings.",
      "PATCH /api/settings"
    );
  }
}
