import { createHash, randomBytes, scryptSync, timingSafeEqual } from "crypto";

export const SESSION_COOKIE_NAME = "ielts_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

interface SessionPayload {
  u: string;
  exp: number;
}

function getAuthSecret(override?: string): string | null {
  if (override !== undefined) {
    const trimmed = override.trim();
    return trimmed.length >= 16 ? trimmed : null;
  }
  const explicit = (process.env.AUTH_SECRET ?? "").trim();
  if (explicit.length >= 16) return explicit;

  const dbUrl = (process.env.DATABASE_URL ?? "").trim();
  if (dbUrl.length >= 16) {
    return createHash("sha256")
      .update(`ielts-session-secret-v1:${dbUrl}`, "utf8")
      .digest("hex");
  }
  return null;
}

function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  return new Uint8Array(Buffer.from(normalized + pad, "base64"));
}

async function signHmac(message: string, secret: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return toBase64Url(new Uint8Array(sig));
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const hashA = createHash("sha256").update(a, "utf8").digest();
  const hashB = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(hashA, hashB);
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 32).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const expectedBuf = Buffer.from(expectedHex, "hex");
  const derivedBuf = scryptSync(password, salt, expectedBuf.length);
  if (derivedBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(derivedBuf, expectedBuf);
}

export function verifyCredentials(
  username: string,
  password: string,
  env: {
    expectedUsername?: string;
    passwordHash?: string;
    plainPassword?: string;
  } = {}
): boolean {
  const expectedUsername = (
    env.expectedUsername ??
    process.env.AUTH_USERNAME ??
    ""
  ).trim();
  const passwordHash = (
    env.passwordHash ??
    process.env.AUTH_PASSWORD_HASH ??
    ""
  ).trim();
  const plainPassword =
    env.plainPassword ?? process.env.AUTH_PASSWORD ?? "";

  if (!expectedUsername || (!passwordHash && !plainPassword)) {
    return false;
  }

  const userMatches = constantTimeStringEqual(username.trim(), expectedUsername);

  let passwordMatches = false;
  if (passwordHash) {
    passwordMatches = verifyPasswordHash(password, passwordHash);
  } else if (plainPassword) {
    passwordMatches = constantTimeStringEqual(password, plainPassword);
  }

  return userMatches && passwordMatches;
}

export async function createSessionToken(
  username: string,
  options?: { secret?: string; ttlSeconds?: number; nowSeconds?: number }
): Promise<string> {
  const secret = getAuthSecret(options?.secret);
  if (!secret) {
    throw new Error("AUTH_SECRET must be set (minimum 16 characters)");
  }

  const now = options?.nowSeconds ?? Math.floor(Date.now() / 1000);
  const ttl = options?.ttlSeconds ?? SESSION_MAX_AGE_SECONDS;
  const payload: SessionPayload = { u: username, exp: now + ttl };

  const encodedPayload = toBase64Url(
    new TextEncoder().encode(JSON.stringify(payload))
  );
  const signature = await signHmac(encodedPayload, secret);
  return `${encodedPayload}.${signature}`;
}

export async function verifySessionToken(
  token: string | null | undefined,
  options?: { secret?: string; nowSeconds?: number }
): Promise<{ username: string; exp: number } | null> {
  if (!token) return null;
  const secret = getAuthSecret(options?.secret);
  if (!secret) return null;

  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0 || dotIdx !== token.lastIndexOf(".")) {
    return null;
  }

  const encodedPayload = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = await signHmac(encodedPayload, secret);
  if (!constantTimeStringEqual(providedSig, expectedSig)) {
    return null;
  }

  try {
    const decoded = new TextDecoder().decode(fromBase64Url(encodedPayload));
    const parsed = JSON.parse(decoded) as Partial<SessionPayload>;
    if (typeof parsed.u !== "string" || typeof parsed.exp !== "number") {
      return null;
    }

    const now = options?.nowSeconds ?? Math.floor(Date.now() / 1000);
    if (parsed.exp <= now) {
      return null;
    }

    return { username: parsed.u, exp: parsed.exp };
  } catch {
    return null;
  }
}

export function sanitizeRedirectPath(nextPath: string | null | undefined): string {
  if (!nextPath) return "/";
  const trimmed = nextPath.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.startsWith("/login")
  ) {
    return "/";
  }
  return trimmed;
}
