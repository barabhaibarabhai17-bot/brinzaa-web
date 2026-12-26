/**
 * Pure Web Crypto utilities (Cloudflare Workers, Edge, and Node 20+ compatible).
 * Uses zero Node.js-only modules (`crypto`, `fs`, `Buffer`).
 */

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export function utf8ToBytes(value: string): Uint8Array {
  return textEncoder.encode(value);
}

export function bytesToUtf8(bytes: Uint8Array): string {
  return textDecoder.decode(bytes);
}

/**
 * Copies a Uint8Array into a plain ArrayBuffer-backed view accepted by Web Crypto SubtleCrypto types.
 */
function toCryptoBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLength = (4 - (normalized.length % 4)) % 4;
  return base64ToBytes(normalized + "=".repeat(padLength));
}

export function stringToBase64Url(value: string): string {
  return bytesToBase64Url(utf8ToBytes(value));
}

export function base64UrlToString(value: string): string {
  return bytesToUtf8(base64UrlToBytes(value));
}

export function randomTokenBase64Url(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

/**
 * Constant-time string comparison to prevent timing side channels on signatures and tokens.
 */
export function timingSafeEqualStrings(a: string, b: string): boolean {
  const aBytes = utf8ToBytes(a);
  const bBytes = utf8ToBytes(b);
  const maxLen = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}

async function importHmacKey(
  secret: string,
  usages: KeyUsage[]
): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    toCryptoBuffer(utf8ToBytes(secret)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    usages
  );
}

export async function hmacSha256Base64Url(
  message: string,
  secret: string
): Promise<string> {
  const key = await importHmacKey(secret, ["sign"]);
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    toCryptoBuffer(utf8ToBytes(message))
  );
  return bytesToBase64Url(new Uint8Array(signature));
}

export async function verifyHmacSha256Base64Url(
  message: string,
  signatureBase64Url: string,
  secret: string
): Promise<boolean> {
  try {
    const key = await importHmacKey(secret, ["verify"]);
    const sigBytes = base64UrlToBytes(signatureBase64Url);
    return crypto.subtle.verify(
      "HMAC",
      key,
      toCryptoBuffer(sigBytes),
      toCryptoBuffer(utf8ToBytes(message))
    );
  } catch {
    return false;
  }
}

export async function sha256Hex(message: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    toCryptoBuffer(utf8ToBytes(message))
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Parses a PKCS#8 PEM RSA private key into a Web Crypto RS256 signing key.
 */
export async function importPkcs8RsaPrivateKey(
  pem: string
): Promise<CryptoKey> {
  const stripped = pem
    .replace(/-----BEGIN [A-Z ]+-----/g, "")
    .replace(/-----END [A-Z ]+-----/g, "")
    .replace(/\s+/g, "");
  const der = base64ToBytes(stripped);
  return crypto.subtle.importKey(
    "pkcs8",
    toCryptoBuffer(der),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
}

/**
 * Signs a JWT with RS256 using a Web Crypto RSA private key.
 */
export async function signRs256Jwt(
  payload: Record<string, unknown>,
  privateKey: CryptoKey,
  header: Record<string, unknown> = {}
): Promise<string> {
  const encodedHeader = stringToBase64Url(
    JSON.stringify({ alg: "RS256", typ: "JWT", ...header })
  );
  const encodedPayload = stringToBase64Url(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    toCryptoBuffer(utf8ToBytes(signingInput))
  );
  return `${signingInput}.${bytesToBase64Url(new Uint8Array(signature))}`;
}

/**
 * Imports an RSA public JWK for verifying RS256 JWT signatures (e.g., Firebase ID tokens).
 */
export async function importRsaJwkVerifyKey(jwk: JsonWebKey): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );
}

export async function verifyRs256JwtSignature(
  signingInput: string,
  signatureBase64Url: string,
  publicKey: CryptoKey
): Promise<boolean> {
  try {
    const sigBytes = base64UrlToBytes(signatureBase64Url);
    return crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      publicKey,
      toCryptoBuffer(sigBytes),
      toCryptoBuffer(utf8ToBytes(signingInput))
    );
  } catch {
    return false;
  }
}
