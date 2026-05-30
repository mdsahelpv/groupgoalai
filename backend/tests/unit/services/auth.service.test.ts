import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../src/config/env", () => ({
  env: {
    TWILIO_ACCOUNT_SID: "",
    TWILIO_AUTH_TOKEN: "",
    TWILIO_VERIFY_SERVICE_SID: "",
  },
}));

vi.mock("../../../src/utils/logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { sendOtp, verifyOtp } from "../../../src/services/auth.service";

describe("Auth Service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("sendOtp", () => {
    it("bypasses Twilio when not configured", async () => {
      const result = await sendOtp("+15551234567", "sms");
      expect(result).toBe("dev_bypass");
    });
  });

  describe("verifyOtp", () => {
    it("accepts dev bypass code when Twilio not configured", async () => {
      const result = await verifyOtp("+15551234567", "123456");
      expect(result).toBe(true);
    });

    it("rejects wrong code in dev mode", async () => {
      const result = await verifyOtp("+15551234567", "000000");
      expect(result).toBe(false);
    });
  });
});
