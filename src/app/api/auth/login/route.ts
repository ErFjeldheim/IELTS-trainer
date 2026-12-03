import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { ensureDatabaseReady, getDb } from "@/db";
import { users } from "@/db/schema";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  verifyCredentials,
  verifyPasswordHash,
} from "@/lib/auth";

const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required").max(100),
  password: z.string().min(1, "Password is required").max(200),
});

const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

// Dummy hash evaluated when username is not found to equalize timing
const DUMMY_SCRYPT_HASH =
  "scrypt:00000000000000000000000000000000:0000000000000000000000000000000000000000000000000000000000000000";

const attemptsByIp = new Map<string, { count: number; resetAt: number }>();

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") || "unknown";
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = attemptsByIp.get(ip);
  if (!entry) return false;
  if (entry.resetAt <= now) {
    attemptsByIp.delete(ip);
    return false;
  }
  return entry.count >= MAX_ATTEMPTS;
}

function recordFailure(ip: string): void {
  const now = Date.now();
  const entry = attemptsByIp.get(ip);
  if (!entry || entry.resetAt <= now) {
    attemptsByIp.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

async function authenticateUser(
  username: string,
  password: string
): Promise<boolean> {
  // 1. Check optional env-var credentials first
  if (verifyCredentials(username, password)) {
    return true;
  }

  // 2. Check PostgreSQL users table
  if (!process.env.DATABASE_URL) {
    return false;
  }

  await ensureDatabaseReady();
  const db = getDb();
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.username, username.trim()))
    .limit(1);

  if (!user) {
    // Run scrypt anyway to mitigate user-enumeration timing attacks
    verifyPasswordHash(password, DUMMY_SCRYPT_HASH);
    return false;
  }

  return verifyPasswordHash(password, user.passwordHash);
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  if (isRateLimited(ip)) {
    return NextResponse.json(
      {
        error:
          "Too many failed login attempts. Please try again in 15 minutes.",
      },
      { status: 429 }
    );
  }

  try {
    const body = loginSchema.parse(await request.json());
    const valid = await authenticateUser(body.username, body.password);

    if (!valid) {
      recordFailure(ip);
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    attemptsByIp.delete(ip);

    const token = await createSessionToken(body.username.trim());
    const isHttps =
      request.headers.get("x-forwarded-proto") === "https" ||
      request.nextUrl.protocol === "https:";

    const response = NextResponse.json({
      ok: true,
      username: body.username.trim(),
    });

    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: token,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production" && isHttps,
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    return response;
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        {
          error:
            err.issues[0]?.message ?? "Please enter username and password.",
        },
        { status: 400 }
      );
    }
    console.error("Login API error:", err);
    return NextResponse.json(
      { error: "Authentication service error." },
      { status: 500 }
    );
  }
}
