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

  const labels = hostname.split(".");
  const validDnsName = labels.every(
    (label) =>
      label.length >= 1 &&
      label.length <= 63 &&
      /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label),
  );
  if (!hostname || hostname.length > 253 || !validDnsName) {
    throw new Error("Invalid hostname");
  }
  return hostname;
}

/** Resolve only a persisted domain mapping; unknown hosts have a generic 404 outcome. */
export async function resolveTenantDomain(
  host: string,
  lookup: TenantDomainLookup,
): Promise<
  { status: 200; tenantId: string; hostname: string } | { status: 404 }
> {
  const hostname = normalizeHostname(host);
  const match = await lookup(hostname);
  return match
    ? { status: 200, tenantId: match.tenantId, hostname }
    : { status: 404 };
}
