import { describe, expect, it, vi } from "vitest";
import {
  ARGON2ID_OPTIONS,
  createOtpCode,
  createSessionToken,
  hashPassword,
  hashSessionToken,
  keyedHash,
  normalizeEmail,
  normalizePhoneE164,
  safeHexEqual,
  verifyPassword,
} from "../../src/modules/identity/security";
import {
  authCookieConfiguration,
  isPasswordAuthenticationAllowed,
} from "../../src/modules/identity/auth-policy";
import { ConsoleOtpProvider } from "../../src/modules/identity/console-otp-provider";
import { AfricasTalkingOtpProvider } from "../../src/modules/identity/africas-talking-otp-provider";
import { createOtpProvider } from "../../src/modules/identity/otp-provider-factory";
import { getEnv } from "../../src/shared/config/env";

describe("identity security primitives", () => {
  it("uses Argon2id with OWASP's current minimum memory and work factor", async () => {
    const hash = await hashPassword("a long example staff password");

    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(ARGON2ID_OPTIONS.memoryCost).toBeGreaterThanOrEqual(19_456);
    expect(ARGON2ID_OPTIONS.timeCost).toBeGreaterThanOrEqual(2);
    expect(await verifyPassword(hash, "a long example staff password")).toBe(
      true,
    );
    expect(await verifyPassword(hash, "incorrect password")).toBe(false);
    expect(await verifyPassword("not a password hash", "anything")).toBe(false);
  });

  it("normalizes email and phone identifiers", () => {
    expect(normalizeEmail(" Staff@Example.COM ")).toBe("staff@example.com");
    expect(normalizePhoneE164("0712 345 678")).toBe("+254712345678");
    expect(normalizePhoneE164("+254712345678")).toBe("+254712345678");
    expect(() => normalizePhoneE164("not a phone number")).toThrow();
    expect(() => normalizePhoneE164("Call me at 0712345678 please")).toThrow();
  });

  it("creates unpredictable opaque session tokens and one-way token hashes", () => {
    const one = createSessionToken();
    const two = createSessionToken();
    expect(one).not.toBe(two);
    expect(Buffer.from(one, "base64url")).toHaveLength(32);
    expect(hashSessionToken(one)).not.toBe(one);
    expect(
      safeHexEqual(keyedHash("value", "secret"), keyedHash("value", "secret")),
    ).toBe(true);
    expect(
      safeHexEqual(keyedHash("value", "secret"), keyedHash("other", "secret")),
    ).toBe(false);
  });

  it("creates fixed-width random OTP values", () => {
    const codes = Array.from({ length: 100 }, createOtpCode);
    expect(codes.every((code) => /^\d{6}$/.test(code))).toBe(true);
    expect(new Set(codes).size).toBeGreaterThan(1);
  });

  it("normalizes the demo password policy without a bypass", () => {
    expect(
      isPasswordAuthenticationAllowed({
        isDemoUser: true,
        membershipRole: "CUSTOMER",
        demoMode: true,
      }),
    ).toBe(true);
    expect(
      isPasswordAuthenticationAllowed({
        isDemoUser: true,
        membershipRole: "CUSTOMER",
        demoMode: false,
      }),
    ).toBe(false);
    expect(
      isPasswordAuthenticationAllowed({
        isDemoUser: false,
        membershipRole: "CUSTOMER",
        demoMode: true,
      }),
    ).toBe(false);
    expect(
      isPasswordAuthenticationAllowed({
        isDemoUser: true,
        membershipRole: "STAFF",
        demoMode: false,
      }),
    ).toBe(false);
  });

  it("uses host-only secure cookie names in production and HTTPS environments", () => {
    expect(
      authCookieConfiguration({
        NODE_ENV: "production",
        APP_BASE_URL: "http://kaffa.localhost:3000",
      }),
    ).toEqual({
      secure: true,
      sessionName: "__Host-kh_session",
      csrfName: "__Host-kh_csrf",
    });
    expect(
      authCookieConfiguration({
        NODE_ENV: "development",
        APP_BASE_URL: "https://kaffa.localhost",
      }).secure,
    ).toBe(true);
  });

  it("keeps the console OTP adapter silent and rejects it in production", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const code = "123456";
    await expect(
      new ConsoleOtpProvider().sendVerificationCode({
        phoneNumber: "+254700000001",
        code,
        expiresAt: new Date(Date.now() + 300_000),
      }),
    ).resolves.toEqual({ developmentCode: code });
    expect(log).not.toHaveBeenCalled();
    expect(info).not.toHaveBeenCalled();
    log.mockRestore();
    info.mockRestore();

    const productionEnv = getEnv({
      NODE_ENV: "production",
      DATABASE_URL: "postgresql://user:pass@localhost:5432/app",
      SESSION_SECRET: "test-only-session-secret-0123456789abcdef",
      QR_SIGNING_KEY_CURRENT: "test-only-qr-signing-key-0123456789abcdef",
      OTP_PROVIDER: "console",
    });
    expect(() => createOtpProvider(productionEnv)).toThrow(
      "Verification service is unavailable",
    );
  });

  it("uses only the fixed Africa's Talking endpoint and sanitizes provider failures", async () => {
    const fetchImplementation = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          SMSMessageData: {
            Recipients: [{ status: "Success" }],
          },
        }),
        { status: 201 },
      ),
    );
    const adapter = new AfricasTalkingOtpProvider(
      "sandbox",
      "test-api-key",
      fetchImplementation,
    );
    await expect(
      adapter.sendVerificationCode({
        phoneNumber: "+254712345678",
        code: "123456",
        expiresAt: new Date(Date.now() + 300_000),
      }),
    ).resolves.toEqual({});
    const [url, init] = fetchImplementation.mock.calls[0] ?? [];
    expect(url).toBe(
      "https://api.sandbox.africastalking.com/version1/messaging",
    );
    expect(init?.redirect).toBe("error");
    expect(new Headers(init?.headers).get("apikey")).toBe("test-api-key");

    const failed = new AfricasTalkingOtpProvider(
      "sandbox",
      "test-api-key",
      vi.fn<typeof fetch>().mockResolvedValue(
        new Response("provider error with sensitive details", {
          status: 503,
        }),
      ),
    );
    await expect(
      failed.sendVerificationCode({
        phoneNumber: "+254712345678",
        code: "123456",
        expiresAt: new Date(Date.now() + 300_000),
      }),
    ).rejects.toThrow("Verification service is unavailable");
  });
});
