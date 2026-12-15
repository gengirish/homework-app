import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { failureKey } from "./failure-key";

describe("failureKey", () => {
  beforeEach(() => {
    process.env.SUPABASE_SECRET_KEY = "test-secret-key";
  });

  it("is the hex HMAC-SHA256 of the login ID, with the secret key as the key", () => {
    const key = failureKey("+447700900123b");
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).toBe(createHmac("sha256", "test-secret-key").update("+447700900123b").digest("hex"));
    expect(key).not.toContain("447700900123");
  });

  it("gives a different key for the other person on the same phone", () => {
    expect(failureKey("+447700900123")).not.toBe(failureKey("+447700900123b"));
  });
});
