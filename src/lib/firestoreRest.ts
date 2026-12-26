import {
  importPkcs8RsaPrivateKey,
  signRs256Jwt,
} from "./cryptoWeb";
import {
  getFirebaseServerConfig,
  getFirestoreDatabaseBaseUrl,
  getFirestoreDocumentsBaseUrl,
  getFirestoreDocumentsResourcePath,
} from "./firebaseServerConfig";
import { DOC_ID_REGEX } from "./firestoreSchemas";

/**
 * Pure Web-standard Firestore REST API v1 client for Cloudflare Workers.
 * Targets the existing named database configured in `firebaseServerConfig.ts`.
 * Zero `firebase-admin`, zero `fs`/`path`/`crypto`/`Buffer`.
 */

const GOOGLE_OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
const FIRESTORE_OAUTH_SCOPE = "https://www.googleapis.com/auth/datastore";
const TOKEN_EXPIRY_BUFFER_SECONDS = 300; // Refresh 5 minutes before expiry
const REQUEST_TIMEOUT_MS = 12_000;

export type FirestoreErrorCode =
  | "CONFIG_MISSING"
  | "AUTH_FAILED"
  | "NOT_FOUND"
  | "PERMISSION_DENIED"
  | "CONFLICT"
  | "VALIDATION_ERROR"
  | "QUOTA_EXCEEDED"
  | "NETWORK_ERROR"
  | "UNKNOWN";

export class FirestoreServiceError extends Error {
  readonly code: FirestoreErrorCode;
  readonly status: number;
  readonly path: string;

  constructor(
    code: FirestoreErrorCode,
    message: string,
    status: number,
    path: string
  ) {
    super(message);
    this.name = "FirestoreServiceError";
    this.code = code;
    this.status = status;
    this.path = path;
  }
}

export interface FirestoreDocResult<T> {
  id: string;
  name: string;
  data: T;
  createTime?: string;
  updateTime?: string;
}

export interface FirestoreAuthOptions {
  /**
   * Optional caller Firebase ID token (executes under `firestore.rules` as that user).
   * When omitted, mints a cached service-account OAuth2 access token.
   */
  userIdToken?: string;
  /**
   * Opt-in ONLY for strictly public, read-only collections allowed by `firestore.rules`
   * (settings, products, categories, faqs, approved reviews, capability-keyed order_tracking).
   * Used solely when no service account is configured; writes and private reads never set this.
   */
  allowPublicRead?: boolean;
  /**
   * Opt-in ONLY for strictly public, create-only operations allowed by `firestore.rules`
   * (reviews pending create, newsletter_subscribers, contact_messages, atomic guest orders + order_tracking create).
   * Used solely when no service account is configured; updates and deletes never set this.
   */
  allowPublicCreate?: boolean;
}

const PUBLIC_CREATE_COLLECTIONS = new Set([
  "reviews",
  "newsletter_subscribers",
  "contact_messages",
  "orders",
  "order_tracking",
]);

export function hasServiceAccountConfigured(): boolean {
  const cfg = getFirebaseServerConfig();
  return Boolean(cfg.clientEmail && cfg.privateKeyPem);
}

export interface FirestoreWritePrecondition {
  exists?: boolean;
  updateTime?: string;
}

export type FirestoreRestValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { stringValue: string }
  | { timestampValue: string }
  | { arrayValue: { values?: FirestoreRestValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreRestValue> } };

interface RawFirestoreDocument {
  name?: string;
  fields?: Record<string, FirestoreRestValue>;
  createTime?: string;
  updateTime?: string;
}

interface CachedAccessToken {
  cacheKey: string;
  accessToken: string;
  expiresAtEpochSec: number;
}

let cachedToken: CachedAccessToken | null = null;
let inFlightTokenPromise: Promise<string> | null = null;
let cachedPrivateKey: { pem: string; key: CryptoKey } | null = null;

function isSafeKey(key: string): boolean {
  return key !== "__proto__" && key !== "constructor" && key !== "prototype";
}

export function isValidFirestoreDocId(id: string): boolean {
  return DOC_ID_REGEX.test(id);
}

/**
 * Splits a collection path (e.g., `products` or `users/uid123/addresses`) into
 * safe encoded segments and validates each segment.
 */
function encodeCollectionPath(collectionPath: string): string {
  const segments = collectionPath.split("/").filter(Boolean);
  if (segments.length === 0 || segments.length % 2 === 0) {
    throw new FirestoreServiceError(
      "VALIDATION_ERROR",
      `Invalid collection path: ${collectionPath}`,
      400,
      collectionPath
    );
  }
  for (const segment of segments) {
    if (!isValidFirestoreDocId(segment)) {
      throw new FirestoreServiceError(
        "VALIDATION_ERROR",
        `Invalid path segment in ${collectionPath}`,
        400,
        collectionPath
      );
    }
  }
  return segments.map(encodeURIComponent).join("/");
}

function encodeDocumentPath(collectionPath: string, docId: string): string {
  if (!isValidFirestoreDocId(docId)) {
    throw new FirestoreServiceError(
      "VALIDATION_ERROR",
      `Invalid document ID for ${collectionPath}`,
      400,
      `${collectionPath}/${docId}`
    );
  }
  return `${encodeCollectionPath(collectionPath)}/${encodeURIComponent(docId)}`;
}

function buildDocumentResourceName(
  collectionPath: string,
  docId: string
): string {
  return `${getFirestoreDocumentsResourcePath()}/${encodeDocumentPath(collectionPath, docId)}`;
}

function extractDocId(resourceName: string | undefined): string {
  if (!resourceName) return "";
  const idx = resourceName.lastIndexOf("/");
  return idx >= 0 ? decodeURIComponent(resourceName.slice(idx + 1)) : resourceName;
}

// ============================================================================
// JS <-> FIRESTORE REST VALUE CODEC
// ============================================================================

export function toFirestoreValue(value: unknown): FirestoreRestValue {
  if (value === null || value === undefined) {
    return { nullValue: null };
  }
  if (typeof value === "boolean") {
    return { booleanValue: value };
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new FirestoreServiceError(
        "VALIDATION_ERROR",
        "Non-finite number cannot be stored in Firestore.",
        400,
        "codec"
      );
    }
    if (Number.isSafeInteger(value) && !Object.is(value, -0)) {
      return { integerValue: String(value) };
    }
    return { doubleValue: value };
  }
  if (typeof value === "string") {
    return { stringValue: value };
  }
  if (value instanceof Date) {
    // Store timestamps as ISO strings to match existing firebase-blueprint.json schemas
    return { stringValue: value.toISOString() };
  }
  if (Array.isArray(value)) {
    return {
      arrayValue: {
        values: value
          .filter((item) => item !== undefined)
          .map((item) => toFirestoreValue(item)),
      },
    };
  }
  if (typeof value === "object") {
    const fields: Record<string, FirestoreRestValue> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (!isSafeKey(k) || v === undefined) continue;
      fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  throw new FirestoreServiceError(
    "VALIDATION_ERROR",
    `Unsupported Firestore value type: ${typeof value}`,
    400,
    "codec"
  );
}

export function fromFirestoreValue(value: FirestoreRestValue): unknown {
  if ("nullValue" in value) return null;
  if ("booleanValue" in value) return value.booleanValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return value.doubleValue;
  if ("stringValue" in value) return value.stringValue;
  if ("timestampValue" in value) return value.timestampValue;
  if ("arrayValue" in value) {
    return (value.arrayValue.values || []).map((item) =>
      fromFirestoreValue(item)
    );
  }
  if ("mapValue" in value) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value.mapValue.fields || {})) {
      if (!isSafeKey(k)) continue;
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return null;
}

export function toFirestoreFields(
  data: Record<string, unknown>
): Record<string, FirestoreRestValue> {
  const fields: Record<string, FirestoreRestValue> = {};
  for (const [k, v] of Object.entries(data)) {
    if (!isSafeKey(k) || v === undefined) continue;
    fields[k] = toFirestoreValue(v);
  }
  return fields;
}

export function fromFirestoreFields<T>(
  fields: Record<string, FirestoreRestValue> | undefined
): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields || {})) {
    if (!isSafeKey(k)) continue;
    out[k] = fromFirestoreValue(v);
  }
  return out as T;
}

function mapRawDoc<T>(raw: RawFirestoreDocument): FirestoreDocResult<T> {
  return {
    id: extractDocId(raw.name),
    name: raw.name || "",
    data: fromFirestoreFields<T>(raw.fields),
    createTime: raw.createTime,
    updateTime: raw.updateTime,
  };
}

// ============================================================================
// SERVICE ACCOUNT OAUTH2 ACCESS TOKEN (CACHED + DEDUPED)
// ============================================================================

export function invalidateServiceAccountTokenCache(): void {
  cachedToken = null;
}

export async function getServiceAccountAccessToken(
  forceRefresh = false
): Promise<string> {
  const cfg = getFirebaseServerConfig();
  if (!cfg.clientEmail || !cfg.privateKeyPem) {
    throw new FirestoreServiceError(
      "CONFIG_MISSING",
      "Server Firebase credentials (FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY) are not configured.",
      503,
      "oauth/token"
    );
  }

  const cacheKey = `${cfg.projectId}:${cfg.clientEmail}`;
  const nowSec = Math.floor(Date.now() / 1000);

  if (
    !forceRefresh &&
    cachedToken &&
    cachedToken.cacheKey === cacheKey &&
    cachedToken.expiresAtEpochSec - TOKEN_EXPIRY_BUFFER_SECONDS > nowSec
  ) {
    return cachedToken.accessToken;
  }

  if (!forceRefresh && inFlightTokenPromise) {
    return inFlightTokenPromise;
  }

  const refreshPromise = (async () => {
    try {
      let signingKey: CryptoKey;
      if (cachedPrivateKey && cachedPrivateKey.pem === cfg.privateKeyPem) {
        signingKey = cachedPrivateKey.key;
      } else {
        signingKey = await importPkcs8RsaPrivateKey(cfg.privateKeyPem!);
        cachedPrivateKey = { pem: cfg.privateKeyPem!, key: signingKey };
      }

      const issuedAt = Math.floor(Date.now() / 1000);
      const assertion = await signRs256Jwt(
        {
          iss: cfg.clientEmail,
          sub: cfg.clientEmail,
          scope: FIRESTORE_OAUTH_SCOPE,
          aud: GOOGLE_OAUTH_TOKEN_URL,
          iat: issuedAt,
          exp: issuedAt + 3600,
        },
        signingKey
      );

      const body = new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion,
      });

      const res = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!res.ok) {
        throw new FirestoreServiceError(
          "AUTH_FAILED",
          `Google OAuth2 token exchange failed with status ${res.status}.`,
          res.status,
          "oauth/token"
        );
      }

      const json = (await res.json()) as {
        access_token?: string;
        expires_in?: number;
      };
      if (!json.access_token) {
        throw new FirestoreServiceError(
          "AUTH_FAILED",
          "Google OAuth2 response did not include an access token.",
          502,
          "oauth/token"
        );
      }

      const expiresIn = typeof json.expires_in === "number" ? json.expires_in : 3600;
      cachedToken = {
        cacheKey,
        accessToken: json.access_token,
        expiresAtEpochSec: issuedAt + expiresIn,
      };
      return json.access_token;
    } catch (err) {
      if (err instanceof FirestoreServiceError) throw err;
      throw new FirestoreServiceError(
        "AUTH_FAILED",
        "Unable to generate service-account OAuth2 access token.",
        500,
        "oauth/token"
      );
    } finally {
      inFlightTokenPromise = null;
    }
  })();

  inFlightTokenPromise = refreshPromise;
  return refreshPromise;
}

// ============================================================================
// CORE FETCH HELPER
// ============================================================================

function mapHttpError(
  status: number,
  message: string,
  path: string
): FirestoreServiceError {
  if (status === 404) {
    return new FirestoreServiceError("NOT_FOUND", message, status, path);
  }
  if (status === 401) {
    return new FirestoreServiceError("AUTH_FAILED", message, status, path);
  }
  if (status === 403) {
    return new FirestoreServiceError("PERMISSION_DENIED", message, status, path);
  }
  if (status === 409 || status === 412) {
    return new FirestoreServiceError("CONFLICT", message, status, path);
  }
  if (status === 429) {
    return new FirestoreServiceError("QUOTA_EXCEEDED", message, status, path);
  }
  if (status >= 400 && status < 500) {
    return new FirestoreServiceError("VALIDATION_ERROR", message, status, path);
  }
  return new FirestoreServiceError("UNKNOWN", message, status, path);
}

async function parseErrorMessage(res: Response): Promise<string> {
  try {
    const json = (await res.json()) as {
      error?: { message?: string; status?: string };
    };
    return json.error?.message || `Firestore request failed (${res.status}).`;
  } catch {
    return `Firestore request failed (${res.status}).`;
  }
}

async function firestoreFetch(
  url: string,
  init: RequestInit,
  path: string,
  options?: FirestoreAuthOptions,
  allowRetry = true
): Promise<Response> {
  const method = (init.method || "GET").toUpperCase();
  const isSafePublicReadRequest =
    options?.allowPublicRead === true &&
    (method === "GET" || (method === "POST" && url.endsWith(":runQuery")));

  const rootCollection = path.split("/")[0] || "";
  const isSafePublicCreateRequest =
    options?.allowPublicCreate === true &&
    ((method === "PATCH" &&
      url.includes("currentDocument.exists=false") &&
      PUBLIC_CREATE_COLLECTIONS.has(rootCollection)) ||
      (method === "POST" && url.endsWith(":commit") && path === ":commit"));

  const hasServiceAccount = hasServiceAccountConfigured();

  let token: string | null = null;
  if (options?.userIdToken) {
    token = options.userIdToken;
  } else if (hasServiceAccount) {
    token = await getServiceAccountAccessToken();
  } else if (!isSafePublicReadRequest && !isSafePublicCreateRequest) {
    // Throws CONFIG_MISSING (503) for all private reads, updates, deletes, and webhooks
    token = await getServiceAccountAccessToken();
  }

  const headers = new Headers(init.headers);
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new FirestoreServiceError(
      "NETWORK_ERROR",
      "Network error while contacting Firestore.",
      502,
      path
    );
  }

  if (
    res.status === 401 &&
    allowRetry &&
    token !== null &&
    !options?.userIdToken
  ) {
    invalidateServiceAccountTokenCache();
    await getServiceAccountAccessToken(true);
    return firestoreFetch(url, init, path, options, false);
  }

  return res;
}

// ============================================================================
// CRUD, QUERY & ATOMIC BATCH OPERATIONS
// ============================================================================

export async function getDocument<T>(
  collectionPath: string,
  docId: string,
  options?: FirestoreAuthOptions
): Promise<FirestoreDocResult<T> | null> {
  const docPath = `${collectionPath}/${docId}`;
  const url = `${getFirestoreDocumentsBaseUrl()}/${encodeDocumentPath(collectionPath, docId)}`;
  const res = await firestoreFetch(url, { method: "GET" }, docPath, options);

  if (res.status === 404) return null;
  if (!res.ok) {
    throw mapHttpError(res.status, await parseErrorMessage(res), docPath);
  }
  const raw = (await res.json()) as RawFirestoreDocument;
  return mapRawDoc<T>(raw);
}

export async function listDocuments<T>(
  collectionPath: string,
  params: { pageSize?: number; pageToken?: string } = {},
  options?: FirestoreAuthOptions
): Promise<{ docs: FirestoreDocResult<T>[]; nextPageToken?: string }> {
  const encodedCollection = encodeCollectionPath(collectionPath);
  const search = new URLSearchParams();
  const safeSize = Math.min(Math.max(params.pageSize ?? 100, 1), 300);
  search.set("pageSize", String(safeSize));
  if (params.pageToken) {
    search.set("pageToken", params.pageToken);
  }

  const url = `${getFirestoreDocumentsBaseUrl()}/${encodedCollection}?${search.toString()}`;
  const res = await firestoreFetch(
    url,
    { method: "GET" },
    collectionPath,
    options
  );

  if (res.status === 404) return { docs: [] };
  if (!res.ok) {
    throw mapHttpError(res.status, await parseErrorMessage(res), collectionPath);
  }

  const json = (await res.json()) as {
    documents?: RawFirestoreDocument[];
    nextPageToken?: string;
  };
  return {
    docs: (json.documents || []).map((d) => mapRawDoc<T>(d)),
    nextPageToken: json.nextPageToken,
  };
}

/**
 * Creates a document ONLY if it does not already exist (`currentDocument.exists=false`).
 * Prevents accidental overwrites of existing Firestore records.
 */
export async function createDocument<T>(
  collectionPath: string,
  docId: string,
  data: Record<string, unknown>,
  options?: FirestoreAuthOptions
): Promise<FirestoreDocResult<T>> {
  const docPath = `${collectionPath}/${docId}`;
  const encodedDoc = encodeDocumentPath(collectionPath, docId);
  const url = `${getFirestoreDocumentsBaseUrl()}/${encodedDoc}?currentDocument.exists=false`;

  const res = await firestoreFetch(
    url,
    {
      method: "PATCH",
      body: JSON.stringify({ fields: toFirestoreFields(data) }),
    },
    docPath,
    options
  );

  if (!res.ok) {
    throw mapHttpError(res.status, await parseErrorMessage(res), docPath);
  }
  return mapRawDoc<T>((await res.json()) as RawFirestoreDocument);
}

/**
 * Writes a complete document (replace/upsert). Supports optional `updateTime` or `exists` precondition.
 */
export async function setDocument<T>(
  collectionPath: string,
  docId: string,
  data: Record<string, unknown>,
  precondition?: FirestoreWritePrecondition,
  options?: FirestoreAuthOptions
): Promise<FirestoreDocResult<T>> {
  const docPath = `${collectionPath}/${docId}`;
  const encodedDoc = encodeDocumentPath(collectionPath, docId);
  const search = new URLSearchParams();
  if (precondition?.exists !== undefined) {
    search.set("currentDocument.exists", String(precondition.exists));
  }
  if (precondition?.updateTime) {
    search.set("currentDocument.updateTime", precondition.updateTime);
  }
  const query = search.toString();
  const url = `${getFirestoreDocumentsBaseUrl()}/${encodedDoc}${query ? `?${query}` : ""}`;

  const res = await firestoreFetch(
    url,
    {
      method: "PATCH",
      body: JSON.stringify({ fields: toFirestoreFields(data) }),
    },
    docPath,
    options
  );

  if (!res.ok) {
    throw mapHttpError(res.status, await parseErrorMessage(res), docPath);
  }
  return mapRawDoc<T>((await res.json()) as RawFirestoreDocument);
}

/**
 * Partially updates only the keys included in `partialData` using `updateMask.fieldPaths`.
 */
export async function patchDocument<T>(
  collectionPath: string,
  docId: string,
  partialData: Record<string, unknown>,
  precondition?: FirestoreWritePrecondition,
  options?: FirestoreAuthOptions
): Promise<FirestoreDocResult<T>> {
  const docPath = `${collectionPath}/${docId}`;
  const keys = Object.keys(partialData).filter(
    (k) => isSafeKey(k) && partialData[k] !== undefined
  );
  if (keys.length === 0) {
    throw new FirestoreServiceError(
      "VALIDATION_ERROR",
      "No valid fields provided for patch update.",
      400,
      docPath
    );
  }

  const encodedDoc = encodeDocumentPath(collectionPath, docId);
  const search = new URLSearchParams();
  for (const key of keys) {
    search.append("updateMask.fieldPaths", key);
  }
  if (precondition?.exists !== undefined) {
    search.set("currentDocument.exists", String(precondition.exists));
  }
  if (precondition?.updateTime) {
    search.set("currentDocument.updateTime", precondition.updateTime);
  }

  const url = `${getFirestoreDocumentsBaseUrl()}/${encodedDoc}?${search.toString()}`;
  const res = await firestoreFetch(
    url,
    {
      method: "PATCH",
      body: JSON.stringify({ fields: toFirestoreFields(partialData) }),
    },
    docPath,
    options
  );

  if (!res.ok) {
    throw mapHttpError(res.status, await parseErrorMessage(res), docPath);
  }
  return mapRawDoc<T>((await res.json()) as RawFirestoreDocument);
}

export async function deleteDocument(
  collectionPath: string,
  docId: string,
  precondition?: FirestoreWritePrecondition,
  options?: FirestoreAuthOptions
): Promise<void> {
  const docPath = `${collectionPath}/${docId}`;
  const encodedDoc = encodeDocumentPath(collectionPath, docId);
  const search = new URLSearchParams();
  if (precondition?.exists !== undefined) {
    search.set("currentDocument.exists", String(precondition.exists));
  }
  if (precondition?.updateTime) {
    search.set("currentDocument.updateTime", precondition.updateTime);
  }
  const query = search.toString();
  const url = `${getFirestoreDocumentsBaseUrl()}/${encodedDoc}${query ? `?${query}` : ""}`;

  const res = await firestoreFetch(url, { method: "DELETE" }, docPath, options);
  if (!res.ok && res.status !== 404) {
    throw mapHttpError(res.status, await parseErrorMessage(res), docPath);
  }
}

// ============================================================================
// STRUCTURED QUERY SUPPORT
// ============================================================================

export type QueryOp =
  | "EQUAL"
  | "NOT_EQUAL"
  | "LESS_THAN"
  | "LESS_THAN_OR_EQUAL"
  | "GREATER_THAN"
  | "GREATER_THAN_OR_EQUAL"
  | "ARRAY_CONTAINS"
  | "IN";

export interface QueryFilter {
  field: string;
  op: QueryOp;
  value: unknown;
}

export interface QueryOrderBy {
  field: string;
  direction?: "ASCENDING" | "DESCENDING";
}

export interface StructuredQueryOptions {
  filters?: QueryFilter[];
  orderBy?: QueryOrderBy[];
  limit?: number;
  offset?: number;
}

export async function runQuery<T>(
  collectionPath: string,
  params: StructuredQueryOptions = {},
  options?: FirestoreAuthOptions
): Promise<FirestoreDocResult<T>[]> {
  const segments = collectionPath.split("/").filter(Boolean);
  if (segments.length === 0 || segments.length % 2 === 0) {
    throw new FirestoreServiceError(
      "VALIDATION_ERROR",
      `Invalid collection path: ${collectionPath}`,
      400,
      collectionPath
    );
  }

  const collectionId = segments[segments.length - 1];
  const parentSegments = segments.slice(0, -1);
  for (const s of segments) {
    if (!isValidFirestoreDocId(s)) {
      throw new FirestoreServiceError(
        "VALIDATION_ERROR",
        `Invalid segment in query path: ${collectionPath}`,
        400,
        collectionPath
      );
    }
  }

  const parentSuffix =
    parentSegments.length > 0
      ? `/${parentSegments.map(encodeURIComponent).join("/")}`
      : "";
  const url = `${getFirestoreDocumentsBaseUrl()}${parentSuffix}:runQuery`;

  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId }],
    limit: Math.min(Math.max(params.limit ?? 100, 1), 300),
  };

  if (params.offset && params.offset > 0) {
    structuredQuery.offset = Math.floor(params.offset);
  }

  if (params.filters && params.filters.length > 0) {
    const fieldFilters = params.filters.map((f) => ({
      fieldFilter: {
        field: { fieldPath: f.field },
        op: f.op,
        value: toFirestoreValue(f.value),
      },
    }));
    structuredQuery.where =
      fieldFilters.length === 1
        ? fieldFilters[0]
        : {
            compositeFilter: {
              op: "AND",
              filters: fieldFilters,
            },
          };
  }

  if (params.orderBy && params.orderBy.length > 0) {
    structuredQuery.orderBy = params.orderBy.map((o) => ({
      field: { fieldPath: o.field },
      direction: o.direction || "ASCENDING",
    }));
  }

  const res = await firestoreFetch(
    url,
    {
      method: "POST",
      body: JSON.stringify({ structuredQuery }),
    },
    collectionPath,
    options
  );

  if (!res.ok) {
    throw mapHttpError(res.status, await parseErrorMessage(res), collectionPath);
  }

  const rows = (await res.json()) as Array<{ document?: RawFirestoreDocument }>;
  return rows
    .filter((r): r is { document: RawFirestoreDocument } => Boolean(r.document))
    .map((r) => mapRawDoc<T>(r.document));
}

// ============================================================================
// ATOMIC MULTI-DOCUMENT COMMIT
// ============================================================================

export type AtomicWrite =
  | {
      type: "set";
      collection: string;
      id: string;
      data: Record<string, unknown>;
      precondition?: FirestoreWritePrecondition;
    }
  | {
      type: "patch";
      collection: string;
      id: string;
      data: Record<string, unknown>;
      precondition?: FirestoreWritePrecondition;
    }
  | {
      type: "delete";
      collection: string;
      id: string;
      precondition?: FirestoreWritePrecondition;
    };

export async function commitWrites(
  writes: AtomicWrite[],
  options?: FirestoreAuthOptions
): Promise<{ commitTime?: string }> {
  if (writes.length === 0) return {};
  if (writes.length > 500) {
    throw new FirestoreServiceError(
      "VALIDATION_ERROR",
      "Atomic commit cannot exceed 500 operations.",
      400,
      ":commit"
    );
  }

  const serialized = writes.map((w) => {
    const name = buildDocumentResourceName(w.collection, w.id);
    const currentDocument = w.precondition
      ? {
          ...(w.precondition.exists !== undefined
            ? { exists: w.precondition.exists }
            : {}),
          ...(w.precondition.updateTime
            ? { updateTime: w.precondition.updateTime }
            : {}),
        }
      : undefined;

    if (w.type === "delete") {
      return {
        delete: name,
        ...(currentDocument ? { currentDocument } : {}),
      };
    }

    const entry: Record<string, unknown> = {
      update: {
        name,
        fields: toFirestoreFields(w.data),
      },
    };

    if (w.type === "patch") {
      const fieldPaths = Object.keys(w.data).filter(
        (k) => isSafeKey(k) && w.data[k] !== undefined
      );
      entry.updateMask = { fieldPaths };
    }
    if (currentDocument) {
      entry.currentDocument = currentDocument;
    }
    return entry;
  });

  // Enforce that unauthenticated :commit only ever creates `orders` / `order_tracking` docs
  if (options?.allowPublicCreate && !options?.userIdToken && !hasServiceAccountConfigured()) {
    const allAllowedCreates = writes.every(
      (w) =>
        w.type === "set" &&
        w.precondition?.exists === false &&
        (w.collection === "orders" || w.collection === "order_tracking")
    );
    if (!allAllowedCreates) {
      throw new FirestoreServiceError(
        "PERMISSION_DENIED",
        "Public commits may only create validated orders and tracking projections.",
        403,
        ":commit"
      );
    }
  }

  const url = `${getFirestoreDatabaseBaseUrl()}/documents:commit`;
  const res = await firestoreFetch(
    url,
    {
      method: "POST",
      body: JSON.stringify({ writes: serialized }),
    },
    ":commit",
    options
  );

  if (!res.ok) {
    throw mapHttpError(res.status, await parseErrorMessage(res), ":commit");
  }
  const json = (await res.json()) as { commitTime?: string };
  return { commitTime: json.commitTime };
}
