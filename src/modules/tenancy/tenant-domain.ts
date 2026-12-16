export type TenantDomainMatch = { tenantId: string } | null;
export type TenantDomainLookup = (
  hostname: string,
) => Promise<TenantDomainMatch>;

/** Convert a Host header or configured host into a canonical DNS hostname. */
export function normalizeHostname(value: string): string {
  const input = value.trim();
  if (!input || input.includes(",") || input.includes("/")) {
    throw new Error("A single hostname is required");
  }

  let hostname: string;
  try {
    const parsed = new URL(`http://${input}`);
    if (
      parsed.username ||
      parsed.password ||
      parsed.pathname !== "/" ||
      parsed.search ||
      parsed.hash
    ) {
      throw new Error("Invalid hostname");
    }
    hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  } catch {
    throw new Error("Invalid hostname");
  }

  if (!hostname || hostname.length > 253) {
    throw new Error("Invalid hostname");
  }
  return hostname;
}

/** Resolve only a persisted domain mapping; unknown hosts have a generic 404 outcome. */
export async function resolveTenantDomain(
  host: string,
  lookup: TenantDomainLookup,
): Promise<{ status: 200; tenantId: string } | { status: 404 }> {
  const match = await lookup(normalizeHostname(host));
  return match ? { status: 200, tenantId: match.tenantId } : { status: 404 };
}
