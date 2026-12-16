import { describe, expect, it, vi } from "vitest";
import {
  normalizeHostname,
  resolveTenantDomain,
} from "../../src/modules/tenancy/tenant-domain";

describe("tenant domain lookup contract", () => {
  it("normalizes a host header without its port", () => {
    expect(normalizeHostname(" KAFFA.LOCALHOST:3000 ")).toBe("kaffa.localhost");
  });

  it("returns only the matching tenant or a generic not-found status", async () => {
    const lookup = vi.fn(async (hostname: string) =>
      hostname === "kaffa.localhost" ? { tenantId: "tenant-1" } : null,
    );

    await expect(
      resolveTenantDomain("kaffa.localhost", lookup),
    ).resolves.toEqual({
      status: 200,
      tenantId: "tenant-1",
      hostname: "kaffa.localhost",
    });
    await expect(
      resolveTenantDomain("unknown.localhost", lookup),
    ).resolves.toEqual({
      status: 404,
    });
    expect(lookup).toHaveBeenLastCalledWith("unknown.localhost");
  });

  it.each([
    "",
    "foo/bar",
    "foo.example?x=1",
    "first.example,second.example",
    "http://example.com",
  ])("rejects malformed or ambiguous hosts: %s", (host) =>
    expect(() => normalizeHostname(host)).toThrow(),
  );
});
