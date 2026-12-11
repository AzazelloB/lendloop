export const DEFAULT_MAX_SKEW_SECONDS = 300;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const normalized = b64url.replace(/-/g, "+").replace(/_/g, "/");
  const padding =
    normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + padding);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

// Constant-time comparison prevents timing side-channel leaks on HMAC/SHA-256 digests.
export function timingSafeEqualStrings(a: string, b: string): boolean {
  const aBytes = textEncoder.encode(a);
  const bBytes = textEncoder.encode(b);
  if (aBytes.length !== bBytes.length) return false;
  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) diff |= aBytes[i] ^ bBytes[i];
  return diff === 0;
}

export async function sha256Hex(input: string): Promise<string> {
  return toHex(
    await crypto.subtle.digest("SHA-256", textEncoder.encode(input)),
  );
}

async function hmacSha256Bytes(
  secret: string,
  signingInput: string,
): Promise<Uint8Array> {
  if (!secret) throw new Error("HMAC secret is not configured");
  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    textEncoder.encode(signingInput),
  );
  return new Uint8Array(sig);
}

// Binds SHA-256(payload) inside an HS256 JWT so n8n native jwtAuth credentials verify both secret and body integrity.
export async function signPayloadJwt(params: {
  secret: string;
  payload: string;
  issuer: string;
  audience: string;
  nowMs?: number;
  ttlSeconds?: number;
}): Promise<string> {
  const {
    secret,
    payload,
    issuer,
    audience,
    nowMs = Date.now(),
    ttlSeconds = DEFAULT_MAX_SKEW_SECONDS,
  } = params;
  const iat = Math.floor(nowMs / 1000);
  const bodyHash = await sha256Hex(payload);

  const headerPart = bytesToBase64Url(
    textEncoder.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })),
  );
  const payloadPart = bytesToBase64Url(
    textEncoder.encode(
      JSON.stringify({
        iss: issuer,
        aud: audience,
        iat,
        exp: iat + ttlSeconds,
        bodyHash,
      }),
    ),
  );
  const signingInput = `${headerPart}.${payloadPart}`;
  const sigPart = bytesToBase64Url(await hmacSha256Bytes(secret, signingInput));
  return `${signingInput}.${sigPart}`;
}

export async function verifyBearerPayloadJwt(params: {
  secret: string | undefined;
  authorizationHeader: string | null;
  payload: string;
  issuer: string;
  audience: string;
  nowMs?: number;
  maxSkewSeconds?: number;
}): Promise<{ valid: boolean; reason?: string }> {
  const {
    secret,
    authorizationHeader,
    payload,
    issuer,
    audience,
    nowMs = Date.now(),
    maxSkewSeconds = DEFAULT_MAX_SKEW_SECONDS,
  } = params;

  if (!secret)
    return { valid: false, reason: "Server HMAC secret is not configured" };
  if (!authorizationHeader?.toLowerCase().startsWith("bearer ")) {
    return { valid: false, reason: "Missing Bearer authorization token" };
  }

  const parts = authorizationHeader.slice(7).trim().split(".");
  if (parts.length !== 3) return { valid: false, reason: "Malformed JWT" };

  const [headerPart, payloadPart, sigPart] = parts;
  let header: { alg?: unknown };
  let claims: {
    iss?: unknown;
    aud?: unknown;
    exp?: unknown;
    iat?: unknown;
    bodyHash?: unknown;
  };
  try {
    header = JSON.parse(textDecoder.decode(base64UrlToBytes(headerPart)));
    claims = JSON.parse(textDecoder.decode(base64UrlToBytes(payloadPart)));
  } catch {
    return { valid: false, reason: "Invalid JWT encoding" };
  }

  if (header.alg !== "HS256") {
    return { valid: false, reason: "HS256 algorithm required" };
  }

  const expectedSig = bytesToBase64Url(
    await hmacSha256Bytes(secret, `${headerPart}.${payloadPart}`),
  );
  if (!timingSafeEqualStrings(expectedSig, sigPart)) {
    return { valid: false, reason: "JWT HMAC signature mismatch" };
  }

  if (claims.iss !== issuer || claims.aud !== audience) {
    return { valid: false, reason: "JWT issuer or audience mismatch" };
  }

  const nowSec = Math.floor(nowMs / 1000);
  if (typeof claims.exp !== "number" || claims.exp < nowSec) {
    return { valid: false, reason: "JWT expired" };
  }
  if (
    typeof claims.iat === "number" &&
    Math.abs(nowSec - claims.iat) > maxSkewSeconds
  ) {
    return { valid: false, reason: "JWT outside replay window" };
  }
  if (typeof claims.bodyHash !== "string" || claims.bodyHash.length !== 64) {
    return { valid: false, reason: "Missing bodyHash claim" };
  }

  const actualHash = await sha256Hex(payload);
  if (!timingSafeEqualStrings(actualHash, claims.bodyHash.toLowerCase())) {
    return { valid: false, reason: "Payload bodyHash mismatch" };
  }

  return { valid: true };
}

// Signing the method and path ties a token to one endpoint.
export function buildSigningPayload(
  method: string,
  pathAndQuery: string,
  body = "",
): string {
  return [method.toUpperCase(), pathAndQuery, ...(body ? [body] : [])].join(
    ".",
  );
}
