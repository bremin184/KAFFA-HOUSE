import { describe, expect, it } from "vitest";
import { getDemoStaffSeedConfig } from "../../src/shared/database/demo-staff-seed";

const safeUrl = "postgresql://kaffa:kaffa_test@127.0.0.1:5433/kaffa_test";
const password = "a-private-demo-password-of-32-bytes";

function config(overrides: Record<string, string | undefined> = {}) {
  return getDemoStaffSeedConfig({
    NODE_ENV: "test",
    DEMO_MODE: "true",
    DATABASE_URL: safeUrl,
    DEMO_STAFF_MANAGER_PASSWORD: password,
    DEMO_STAFF_PASSWORD: password,
    ...overrides,
  });
}

describe("fictional demo staff seed configuration", () => {
  it("accepts the isolated test database and separately supplied passwords", () => {
    expect(config()).toMatchObject({
      databaseUrl: new URL(safeUrl),
      managerPassword: password,
      staffPassword: password,
    });
  });

  it.each([
    { NODE_ENV: "production" },
    { DEMO_MODE: "false" },
    { DEMO_MODE: undefined },
    { DATABASE_URL: "postgresql://kaffa:secret@remote.example/kaffa_test" },
    { DATABASE_URL: "postgresql://kaffa:secret@localhost:5433/kaffa_dev" },
    { DEMO_STAFF_MANAGER_PASSWORD: undefined },
    { DEMO_STAFF_PASSWORD: undefined },
    { DEMO_STAFF_MANAGER_PASSWORD: "short" },
  ])("rejects unsafe or incomplete configuration %o", (overrides) => {
    expect(() => config(overrides)).toThrow();
  });
});
