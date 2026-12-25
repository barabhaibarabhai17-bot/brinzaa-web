import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { requireAdmin } from "@/lib/auth";
import {
  createAdminSupabaseClient,
  isSupabaseAdminConfigured,
} from "@/lib/supabase/admin";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    if (!admin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only JPG, PNG, WebP, or AVIF images are allowed." },
        { status: 400 }
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be smaller than 5 MB." },
        { status: 400 }
      );
    }

    const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const fileName = `product-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    // Supabase Storage when configured
    if (isSupabaseAdminConfigured()) {
      const supabase = createAdminSupabaseClient();
      const bucket = process.env.SUPABASE_STORAGE_BUCKET || "product-images";
      if (supabase) {
        const { error } = await supabase.storage
          .from(bucket)
          .upload(fileName, buffer, {
            contentType: file.type,
            upsert: false,
          });
        if (error) {
          return NextResponse.json(
            { error: `Supabase Storage upload failed: ${error.message}` },
            { status: 500 }
          );
        }
        const { data: urlData } = supabase.storage
          .from(bucket)
          .getPublicUrl(fileName);
        return NextResponse.json({ url: urlData.publicUrl, storage: "supabase" });
      }
    }

    // Local fallback upload inside public/uploads/
    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    fs.writeFileSync(path.join(uploadsDir, fileName), buffer);
    return NextResponse.json({
      url: `/uploads/${fileName}`,
      storage: "local",
    });
  } catch (err) {
    console.error("POST /api/admin/upload error:", err);
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}
