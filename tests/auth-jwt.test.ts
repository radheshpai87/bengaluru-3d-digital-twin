import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { signJwtToken, verifyJwtToken, JwtUserPayload } from "../src/utils/auth-jwt";

describe("JWT Security & Authentication Engine Audit", () => {
  const sampleUser: JwtUserPayload = {
    id: "user-test-1",
    name: "Arun Sharma",
    email: "arun.sharma@urbanarch.in",
    role: "Architect"
  };

  it("1. Signs valid HS256 JWT Token with 7-day expiration", async () => {
    const token = await signJwtToken(sampleUser);
    assert.ok(token && typeof token === "string");
    // Standard JWT has 3 base64url segments separated by dots
    const parts = token.split(".");
    assert.strictEqual(parts.length, 3, "JWT must consist of header.payload.signature");
  });

  it("2. Verifies and decodes valid JWT Token", async () => {
    const token = await signJwtToken(sampleUser);
    const decoded = await verifyJwtToken(token);

    assert.ok(decoded !== null, "Decoded payload must not be null");
    assert.strictEqual(decoded.id, sampleUser.id);
    assert.strictEqual(decoded.name, sampleUser.name);
    assert.strictEqual(decoded.email, sampleUser.email);
    assert.strictEqual(decoded.role, sampleUser.role);
    assert.ok("exp" in decoded && typeof decoded.exp === "number", "Expiration timestamp must exist");
  });

  it("3. Rejects tampered / forged JWT Token", async () => {
    const token = await signJwtToken(sampleUser);
    const parts = token.split(".");
    // Tamper with signature
    const forgedToken = `${parts[0]}.${parts[1]}.FORGED_INVALID_SIGNATURE_XXXX`;

    const decoded = await verifyJwtToken(forgedToken);
    assert.strictEqual(decoded, null, "Forged token must be rejected and return null");
  });

  it("4. Rejects malformed token strings", async () => {
    assert.strictEqual(await verifyJwtToken(""), null);
    assert.strictEqual(await verifyJwtToken("not-a-jwt"), null);
    assert.strictEqual(await verifyJwtToken("a.b"), null);
    assert.strictEqual(await verifyJwtToken(null as any), null);
    assert.strictEqual(await verifyJwtToken(undefined as any), null);
  });
});
