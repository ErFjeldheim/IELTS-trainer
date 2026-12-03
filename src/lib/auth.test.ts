import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createSessionToken,
  hashPassword,
  sanitizeRedirectPath,
  verifyCredentials,
  verifyPasswordHash,
  verifySessionToken,
} from "./auth";

const TEST_SECRET = "0123456789abcdef0123456789abcdef";

describe("Authentication helpers", () => {
  it("hashes and verifies passwords with scrypt", () => {
    const hashed = hashPassword("my-secret-pass");
    assert.ok(hashed.startsWith("scrypt:"));
    assert.equal(verifyPasswordHash("my-secret-pass", hashed), true);
    assert.equal(verifyPasswordHash("wrong-pass", hashed), false);
    assert.equal(verifyPasswordHash("my-secret-pass", "invalid"), false);
  });

  it("verifies credentials using AUTH_PASSWORD_HASH and AUTH_PASSWORD", () => {
    const hash = hashPassword("correct-horse");
    assert.equal(
      verifyCredentials("Alice", "correct-horse", {
        expectedUsername: "Alice",
        passwordHash: hash,
      }),
      true
    );
    assert.equal(
      verifyCredentials("Alice", "wrong", {
        expectedUsername: "Alice",
        passwordHash: hash,
      }),
      false
    );
    assert.equal(
      verifyCredentials("Bob", "correct-horse", {
        expectedUsername: "Alice",
        passwordHash: hash,
      }),
      false
    );
    assert.equal(
      verifyCredentials("Alice", "plain123", {
        expectedUsername: "Alice",
        plainPassword: "plain123",
      }),
      true
    );
    // Fails closed if auth env is empty
    assert.equal(
      verifyCredentials("Alice", "plain123", {
        expectedUsername: "",
        passwordHash: "",
        plainPassword: "",
      }),
      false
    );
  });

  it("creates, verifies, and rejects tampered or expired session tokens", async () => {
    const now = 1_700_000_000;
    const token = await createSessionToken("Alice", {
      secret: TEST_SECRET,
      ttlSeconds: 3600,
      nowSeconds: now,
    });

    const verified = await verifySessionToken(token, {
      secret: TEST_SECRET,
      nowSeconds: now + 60,
    });
    assert.deepEqual(verified, { username: "Alice", exp: now + 3600 });

    // Tampered token rejected
    const tampered = `${token.slice(0, -2)}AA`;
    assert.equal(
      await verifySessionToken(tampered, {
        secret: TEST_SECRET,
        nowSeconds: now + 60,
      }),
      null
    );

    // Wrong secret rejected
    assert.equal(
      await verifySessionToken(token, {
        secret: "fedcba9876543210fedcba9876543210",
        nowSeconds: now + 60,
      }),
      null
    );

    // Expired token rejected
    assert.equal(
      await verifySessionToken(token, {
        secret: TEST_SECRET,
        nowSeconds: now + 3601,
      }),
      null
    );
  });

  it("sanitizes redirect paths to prevent open redirects", () => {
    assert.equal(sanitizeRedirectPath("/writing"), "/writing");
    assert.equal(sanitizeRedirectPath("/reading?id=1"), "/reading?id=1");
    assert.equal(sanitizeRedirectPath("https://evil.com"), "/");
    assert.equal(sanitizeRedirectPath("//evil.com"), "/");
    assert.equal(sanitizeRedirectPath("/login"), "/");
    assert.equal(sanitizeRedirectPath(null), "/");
  });
});
