import firebaseAppletConfig from "../../firebase-applet-config.json";

export const DEFAULT_PRODUCTION_SITE_URL = "https://brinzaa.com";

/**
 * Returns the canonical public site origin, defaulting to https://brinzaa.com
 * and ignoring empty, invalid, or localhost values in generated SEO metadata.
 */
export function getPublicSiteUrl(): string {
  const raw = cleanEnvValue(process.env.NEXT_PUBLIC_SITE_URL);
  if (!raw) return DEFAULT_PRODUCTION_SITE_URL;
  try {
    const parsed = new URL(raw);
    const hostname = parsed.hostname.toLowerCase();
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "[::1]"
    ) {
      return DEFAULT_PRODUCTION_SITE_URL;
    }
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
  } catch {
    return DEFAULT_PRODUCTION_SITE_URL;
  }
}

/**
 * Bootstrapped verified admin email matching firestore.rules (`isBootstrappedAdmin()`).
 * Additional admins are resolved server-side from the `/admins/{uid}` Firestore collection.
 */
export const BOOTSTRAPPED_ADMIN_EMAIL = "barabhaibarabhai17@gmail.com";

export interface FirebaseServerConfig {
  projectId: string;
  databaseId: string;
  storageBucket: string;
  clientEmail: string | null;
  privateKeyPem: string | null;
  siteUrl: string;
  hasSessionSecret: boolean;
}

export interface FirebaseServerStatus {
  projectId: string;
  databaseId: string;
  storageBucket: string;
  siteUrl: string;
  serviceAccountConfigured: boolean;
  sessionSecretConfigured: boolean;
  missingVars: string[];
}

function cleanEnvValue(value: string | undefined): string | null {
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

/**
 * Normalizes PEM private keys pasted into Cloudflare/Netlify env UIs where
 * newlines are often stored as literal "\n" escape sequences.
 */
export function normalizePrivateKeyPem(raw: string | undefined): string | null {
  const cleaned = cleanEnvValue(raw);
  if (!cleaned) return null;
  const normalized = cleaned.replace(/\\n/g, "\n").replace(/\r\n/g, "\n").trim();
  if (
    !normalized.includes("BEGIN PRIVATE KEY") ||
    !normalized.includes("END PRIVATE KEY")
  ) {
    return null;
  }
  return normalized;
}

/**
 * Returns non-secret and secret server configuration read dynamically from
 * environment variables. Never hardcodes private keys or credentials.
 */
export function getFirebaseServerConfig(): FirebaseServerConfig {
  const projectId =
    cleanEnvValue(process.env.FIREBASE_PROJECT_ID) ||
    firebaseAppletConfig.projectId;
  const databaseId =
    cleanEnvValue(process.env.FIREBASE_DATABASE_ID) ||
    firebaseAppletConfig.firestoreDatabaseId;
  const storageBucket =
    cleanEnvValue(process.env.FIREBASE_STORAGE_BUCKET) ||
    firebaseAppletConfig.storageBucket;
  const clientEmail = cleanEnvValue(process.env.FIREBASE_CLIENT_EMAIL);
  const privateKeyPem = normalizePrivateKeyPem(process.env.FIREBASE_PRIVATE_KEY);
  const siteUrl = (
    cleanEnvValue(process.env.NEXT_PUBLIC_SITE_URL) ||
    DEFAULT_PRODUCTION_SITE_URL
  ).replace(/\/+$/, "");
  const hasSessionSecret = Boolean(cleanEnvValue(process.env.SESSION_SECRET));

  return {
    projectId,
    databaseId,
    storageBucket,
    clientEmail,
    privateKeyPem,
    siteUrl,
    hasSessionSecret,
  };
}

/**
 * Returns the configured SESSION_SECRET or null when unset.
 * Callers must never fall back to a hardcoded string literal.
 */
export function getConfiguredSessionSecret(): string | null {
  return cleanEnvValue(process.env.SESSION_SECRET);
}

/**
 * Safe diagnostic snapshot containing only boolean flags and non-secret IDs.
 */
export function getFirebaseServerStatus(): FirebaseServerStatus {
  const cfg = getFirebaseServerConfig();
  const missingVars: string[] = [];

  if (!cleanEnvValue(process.env.FIREBASE_PROJECT_ID)) {
    missingVars.push("FIREBASE_PROJECT_ID");
  }
  if (!cleanEnvValue(process.env.FIREBASE_DATABASE_ID)) {
    missingVars.push("FIREBASE_DATABASE_ID");
  }
  if (!cfg.clientEmail) {
    missingVars.push("FIREBASE_CLIENT_EMAIL");
  }
  if (!cfg.privateKeyPem) {
    missingVars.push("FIREBASE_PRIVATE_KEY");
  }
  if (!cfg.hasSessionSecret) {
    missingVars.push("SESSION_SECRET");
  }
  if (!cleanEnvValue(process.env.NEXT_PUBLIC_SITE_URL)) {
    missingVars.push("NEXT_PUBLIC_SITE_URL");
  }

  return {
    projectId: cfg.projectId,
    databaseId: cfg.databaseId,
    storageBucket: cfg.storageBucket,
    siteUrl: cfg.siteUrl,
    serviceAccountConfigured: Boolean(cfg.clientEmail && cfg.privateKeyPem),
    sessionSecretConfigured: cfg.hasSessionSecret,
    missingVars,
  };
}

/**
 * Resource path for the existing named Firestore database.
 * Example: projects/elite-outpost-sdrm3/databases/ai-studio-brinzaaweb-.../documents
 */
export function getFirestoreDocumentsResourcePath(): string {
  const { projectId, databaseId } = getFirebaseServerConfig();
  return `projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents`;
}

/**
 * Base REST v1 URL for the existing named Firestore database.
 */
export function getFirestoreDocumentsBaseUrl(): string {
  return `https://firestore.googleapis.com/v1/${getFirestoreDocumentsResourcePath()}`;
}

/**
 * Base REST v1 URL for database-level actions such as `:commit`.
 */
export function getFirestoreDatabaseBaseUrl(): string {
  const { projectId, databaseId } = getFirebaseServerConfig();
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}`;
}
