import { describe, expect, it } from "vitest";
import { assertSafeSeedDatabaseUrl } from "../../src/shared/database/seed-database-target";

describe("demo seed database guard", () => {
  it.each([
    "postgresql://kaffa:kaffa_dev@localhost:5432/kaffa_dev",
    "postgresql://kaffa:kaffa_test@127.0.0.1:5433/kaffa_test",
  ])("allows the known local target %s", (url) => {
    expect(assertSafeSeedDatabaseUrl(url).toString()).toBe(url);
  });

  it.each([
    undefined,
    "postgresql://user:secret@db.example.com:5432/kaffa_dev",
    "postgresql://kaffa:secret@localhost:5432/production",
    "postgresql://kaffa:secret@localhost:5433/kaffa_dev",
  ])("rejects unknown or non-test targets: %s", (url) => {
    expect(() => assertSafeSeedDatabaseUrl(url)).toThrow();
  });
});
