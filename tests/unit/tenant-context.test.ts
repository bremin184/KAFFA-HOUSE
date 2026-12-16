import { describe, expect, it, vi } from "vitest";
import { resolveTenantContext } from "../../src/modules/tenancy/tenant-context";

describe("request tenant context", () => {
  it("resolves context from the normalized request host", async () => {
    const lookup = vi.fn(async (hostname: string) =>
      hostname === "kaffa.localhost" ? { tenantId: "tenant-kaffa" } : null,
    );

    await expect(
      resolveTenantContext("KAFFA.LOCALHOST:3100", lookup),
    ).resolves.toEqual({
      kind: "resolved",
      context: {
        tenantId: "tenant-kaffa",
        hostname: "kaffa.localhost",
      },
    });
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(lookup).toHaveBeenCalledWith("kaffa.localhost");
  });

  it("returns the same generic not-found result for missing, unknown, and malformed hosts", async () => {
    const lookup = vi.fn(async () => null);

    await expect(resolveTenantContext(null, lookup)).resolves.toEqual({
      kind: "not-found",
    });
    await expect(
      resolveTenantContext("unknown.localhost", lookup),
    ).resolves.toEqual({ kind: "not-found" });
    await expect(
      resolveTenantContext("bad..localhost", lookup),
    ).resolves.toEqual({
      kind: "not-found",
    });
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(lookup).toHaveBeenCalledWith("unknown.localhost");
  });

  it("keeps concurrent host resolutions isolated", async () => {
    const lookup = vi.fn(async (hostname: string) => {
      if (hostname === "one.localhost") return { tenantId: "tenant-one" };
      if (hostname === "two.localhost") return { tenantId: "tenant-two" };
      return null;
    });

    const [one, two] = await Promise.all([
      resolveTenantContext("one.localhost", lookup),
      resolveTenantContext("two.localhost", lookup),
    ]);

    expect(one).toEqual({
      kind: "resolved",
      context: { tenantId: "tenant-one", hostname: "one.localhost" },
    });
    expect(two).toEqual({
      kind: "resolved",
      context: { tenantId: "tenant-two", hostname: "two.localhost" },
    });
  });

  it("fails closed without exposing database errors", async () => {
    const lookup = vi.fn(async () => {
      throw new Error("sensitive database connection details");
    });

    const result = await resolveTenantContext("kaffa.localhost", lookup);
    expect(result).toEqual({ kind: "unavailable" });
    expect(JSON.stringify(result)).not.toContain("sensitive");
  });
});
