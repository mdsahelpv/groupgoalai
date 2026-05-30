import { describe, it, expect } from "vitest";
import { encrypt, decrypt, hash, generateApiKey } from "../../../src/utils/crypto";

describe("Crypto", () => {
  it("encrypts and decrypts text", () => {
    const original = "sensitive-data-123";
    const encrypted = encrypt(original);
    expect(encrypted).not.toBe(original);
    const decrypted = decrypt(encrypted);
    expect(decrypted).toBe(original);
  });

  it("produces different ciphertexts for same input", () => {
    const original = "test-data";
    const e1 = encrypt(original);
    const e2 = encrypt(original);
    expect(e1).not.toBe(e2);
  });

  it("hashes consistently", () => {
    const h1 = hash("hello");
    const h2 = hash("hello");
    expect(h1).toBe(h2);
  });

  it("generates valid API keys", () => {
    const key = generateApiKey();
    expect(key).toMatch(/^ggai_[A-Za-z0-9_-]{32,}$/);
  });

  it("throws on invalid encrypted text", () => {
    expect(() => decrypt("invalid")).toThrow();
  });
});
