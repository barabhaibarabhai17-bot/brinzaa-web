import { NextRequest, NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/firebaseAuthServer";
import { R2StorageError, uploadObjectToR2 } from "@/lib/r2Storage";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

const AVIF_BRANDS = new Set(["avif", "avis", "mif1", "miaf"]);

function matchesAscii(bytes: Uint8Array, offset: number, text: string): boolean {
  if (bytes.byteLength < offset + text.length) return false;
  for (let i = 0; i < text.length; i++) {
    if (bytes[offset + i] !== text.charCodeAt(i)) return false;
  }
  return true;
}

function detectImageMimeType(bytes: Uint8Array): string | null {
  // JPEG: FF D8 FF
  if (
    bytes.byteLength >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.byteLength >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: RIFF....WEBP
  if (matchesAscii(bytes, 0, "RIFF") && matchesAscii(bytes, 8, "WEBP")) {
    return "image/webp";
  }

  // AVIF: ....ftyp<brand>
  if (bytes.byteLength >= 12 && matchesAscii(bytes, 4, "ftyp")) {
    const brand = String.fromCharCode(
      bytes[8],
      bytes[9],
      bytes[10],
      bytes[11]
    ).toLowerCase();
    if (AVIF_BRANDS.has(brand)) {
      return "image/avif";
    }
  }

  return null;
}

function buildObjectKey(ext: string): string {
  const randomBytes = new Uint8Array(6);
  crypto.getRandomValues(randomBytes);
  const randomHex = Array.from(randomBytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `products/product-${Date.now()}-${randomHex}.${ext}`;
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminUser(req);
  if (auth.response || !auth.user) return auth.response!;

  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No image file provided." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const rawDeclaredMime = file.type.trim().toLowerCase();
    const declaredMime =
      rawDeclaredMime === "image/jpg" || rawDeclaredMime === "image/pjpeg"
        ? "image/jpeg"
        : rawDeclaredMime;

    if (
      declaredMime !== "" &&
      declaredMime !== "application/octet-stream" &&
      !(declaredMime in ALLOWED_IMAGE_TYPES)
    ) {
      return NextResponse.json(
        { error: "Only JPG, PNG, WebP, or AVIF images are allowed." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: "The selected image file is empty." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be smaller than 5 MB." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be non-empty and smaller than 5 MB." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const detectedMime = detectImageMimeType(bytes);
    if (!detectedMime || !(detectedMime in ALLOWED_IMAGE_TYPES)) {
      return NextResponse.json(
        { error: "Invalid image file content. Upload a real JPG, PNG, WebP, or AVIF image." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    // Derive extension strictly from verified file signature, never from filename
    const ext = ALLOWED_IMAGE_TYPES[detectedMime];
    const objectKey = buildObjectKey(ext);

    const uploaded = await uploadObjectToR2({
      key: objectKey,
      body: bytes,
      contentType: detectedMime,
      cacheControl: "public, max-age=31536000, immutable",
    });

    const publicUrl = uploaded.url.trim();
    if (!publicUrl || !publicUrl.startsWith("https://")) {
      return NextResponse.json(
        { error: "Cloudflare R2 did not return a valid public HTTPS image URL." },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        url: publicUrl,
        key: uploaded.key,
        storage: "r2",
        contentType: detectedMime,
        size: bytes.byteLength,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    if (err instanceof R2StorageError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status, headers: { "Cache-Control": "no-store" } }
      );
    }

    console.error("POST /api/admin/upload error:", {
      message: err instanceof Error ? err.message : "unknown",
    });
    return NextResponse.json(
      { error: "Upload failed." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
