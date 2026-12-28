/**
 * Cloudflare R2 object upload client using the AWS S3 SDK (`@aws-sdk/client-s3`).
 *
 * Required server-side environment variables:
 * - R2_ACCOUNT_ID
 * - R2_ACCESS_KEY_ID
 * - R2_SECRET_ACCESS_KEY
 * - R2_BUCKET_NAME
 * - R2_PUBLIC_URL (e.g. https://images.brinzaa.com)
 */

import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const R2_REGION = "auto";
const UPLOAD_TIMEOUT_MS = 20_000;

const ACCOUNT_ID_REGEX = /^[a-f0-9]{32}$/i;
const BUCKET_NAME_REGEX = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/;
const OBJECT_KEY_REGEX = /^[a-zA-Z0-9/._-]+$/;

export type R2ErrorCode =
  | "R2_NOT_CONFIGURED"
  | "R2_INVALID_CONFIG"
  | "R2_UPLOAD_FAILED"
  | "R2_INVALID_INPUT";

export class R2StorageError extends Error {
  readonly code: R2ErrorCode;
  readonly status: number;

  constructor(code: R2ErrorCode, message: string, status: number) {
    super(message);
    this.name = "R2StorageError";
    this.code = code;
    this.status = status;
  }
}

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
}

export interface R2Status {
  configured: boolean;
  missingVars: string[];
}

export interface R2UploadResult {
  key: string;
  url: string;
  etag: string | null;
}

let cachedClient: S3Client | null = null;
let cachedIdentity: {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
} | null = null;

function cleanEnv(value: string | undefined): string | null {
  if (!value) return null;
  let cleaned = value.trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned.length > 0 ? cleaned : null;
}

function normalizePublicBaseUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.search || parsed.hash) return null;
    const path = parsed.pathname.replace(/\/+$/, "");
    return `${parsed.origin}${path}`;
  } catch {
    return null;
  }
}

export function getR2Status(): R2Status {
  const missingVars: string[] = [];
  if (!cleanEnv(process.env.R2_ACCOUNT_ID)) missingVars.push("R2_ACCOUNT_ID");
  if (!cleanEnv(process.env.R2_ACCESS_KEY_ID)) missingVars.push("R2_ACCESS_KEY_ID");
  if (!cleanEnv(process.env.R2_SECRET_ACCESS_KEY)) {
    missingVars.push("R2_SECRET_ACCESS_KEY");
  }
  if (!cleanEnv(process.env.R2_BUCKET_NAME)) missingVars.push("R2_BUCKET_NAME");
  if (!cleanEnv(process.env.R2_PUBLIC_URL)) missingVars.push("R2_PUBLIC_URL");

  return {
    configured: missingVars.length === 0,
    missingVars,
  };
}

export function getR2Config(): R2Config {
  const accountId = cleanEnv(process.env.R2_ACCOUNT_ID);
  const accessKeyId = cleanEnv(process.env.R2_ACCESS_KEY_ID);
  const secretAccessKey = cleanEnv(process.env.R2_SECRET_ACCESS_KEY);
  const bucketName = cleanEnv(process.env.R2_BUCKET_NAME);
  const rawPublicUrl = cleanEnv(process.env.R2_PUBLIC_URL);

  const status = getR2Status();
  if (
    !status.configured ||
    !accountId ||
    !accessKeyId ||
    !secretAccessKey ||
    !bucketName ||
    !rawPublicUrl
  ) {
    console.error("[R2 config] Missing required environment variables", {
      missingVars: status.missingVars,
    });
    throw new R2StorageError(
      "R2_NOT_CONFIGURED",
      `Image storage (Cloudflare R2) is not configured yet. Missing: ${status.missingVars.join(", ")}.`,
      503
    );
  }

  if (!ACCOUNT_ID_REGEX.test(accountId)) {
    throw new R2StorageError(
      "R2_INVALID_CONFIG",
      "Invalid Cloudflare R2 account ID configuration.",
      503
    );
  }

  if (!BUCKET_NAME_REGEX.test(bucketName)) {
    throw new R2StorageError(
      "R2_INVALID_CONFIG",
      "Invalid Cloudflare R2 bucket name configuration.",
      503
    );
  }

  const publicUrl = normalizePublicBaseUrl(rawPublicUrl);
  if (!publicUrl) {
    throw new R2StorageError(
      "R2_INVALID_CONFIG",
      "Invalid Cloudflare R2 public URL configuration. Use an https:// base URL.",
      503
    );
  }

  return {
    accountId: accountId.toLowerCase(),
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicUrl,
  };
}

function getR2Client(config: R2Config): S3Client {
  if (
    cachedClient &&
    cachedIdentity &&
    cachedIdentity.accountId === config.accountId &&
    cachedIdentity.accessKeyId === config.accessKeyId &&
    cachedIdentity.secretAccessKey === config.secretAccessKey
  ) {
    return cachedClient;
  }

  cachedClient = new S3Client({
    region: R2_REGION,
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  cachedIdentity = {
    accountId: config.accountId,
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
  };

  return cachedClient;
}

function encodeRfc3986(segment: string): string {
  return encodeURIComponent(segment).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function encodeObjectPath(key: string): string {
  return key.split("/").map(encodeRfc3986).join("/");
}

/**
 * Validates and uploads a binary object to Cloudflare R2 using the AWS S3 SDK.
 */
export async function uploadObjectToR2(input: {
  key: string;
  body: Uint8Array;
  contentType: string;
  cacheControl?: string;
}): Promise<R2UploadResult> {
  const config = getR2Config();
  const key = input.key.replace(/^\/+/, "");

  if (
    !key ||
    key.includes("..") ||
    key.includes("//") ||
    !OBJECT_KEY_REGEX.test(key)
  ) {
    throw new R2StorageError(
      "R2_INVALID_INPUT",
      "Invalid storage object key.",
      400
    );
  }

  if (input.body.byteLength === 0) {
    throw new R2StorageError(
      "R2_INVALID_INPUT",
      "Uploaded file is empty.",
      400
    );
  }

  const client = getR2Client(config);
  const cacheControl =
    input.cacheControl || "public, max-age=31536000, immutable";
  const contentType = input.contentType.trim().toLowerCase();

  try {
    const command = new PutObjectCommand({
      Bucket: config.bucketName,
      Key: key,
      Body: input.body,
      ContentType: contentType,
      CacheControl: cacheControl,
      ContentLength: input.body.byteLength,
    });

    const result = await client.send(command, {
      abortSignal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
    });

    return {
      key,
      url: `${config.publicUrl}/${encodeObjectPath(key)}`,
      etag: result.ETag ?? null,
    };
  } catch (err) {
    const metadata =
      typeof err === "object" && err !== null && "$metadata" in err
        ? (err as { $metadata?: { httpStatusCode?: number } }).$metadata
        : undefined;
    const httpStatus = metadata?.httpStatusCode ?? null;
    console.error("[R2 upload] Upload failed", {
      key,
      status: httpStatus,
      errorName: err instanceof Error ? err.name : "unknown",
    });
    const message =
      httpStatus === 403
        ? "Cloudflare R2 denied the upload (403). Check R2 API token write permissions and credentials."
        : httpStatus === 404
          ? "Cloudflare R2 bucket was not found (404). Check R2_BUCKET_NAME and R2_ACCOUNT_ID."
          : "Cloudflare R2 upload failed. Check bucket permissions and credentials.";
    throw new R2StorageError("R2_UPLOAD_FAILED", message, 502);
  }
}
