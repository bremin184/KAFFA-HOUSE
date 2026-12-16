import { describe, expect, it } from "vitest";
import { getEnv } from "../../src/shared/config/env";

describe("application environment", () => {
  it("rejects demo mode without an allowed host", () => {
    expect(() =>
      getEnv({ NODE_ENV: "test", DEMO_MODE: "true", DEMO_HOSTS: "" }),
    ).toThrow(/DEMO_HOSTS/);
  });

  it("accepts demo mode with an explicit host", () => {
    const env = getEnv({
      NODE_ENV: "test",
      DEMO_MODE: "true",
      DEMO_HOSTS: "kaffa.localhost",
    });
    expect(env.DEMO_MODE).toBe(true);
  });

  it("requires database and signing secrets in production", () => {
    expect(() =>
      getEnv({
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://user:pass@localhost:5432/app",
        DIRECT_URL: "postgresql://user:pass@localhost:5432/app",
      }),
    ).toThrow(/SESSION_SECRET/);
  });

  it("accepts production configuration with explicit secrets", () => {
    const env = getEnv({
      NODE_ENV: "production",
      DATABASE_URL: "postgresql://user:pass@localhost:5432/app",
      SESSION_SECRET: "test-only-session-secret-0123456789abcdef",
      QR_SIGNING_KEY_CURRENT: "test-only-qr-signing-key-0123456789abcdef",
    });
    expect(env.NODE_ENV).toBe("production");
  });
});
