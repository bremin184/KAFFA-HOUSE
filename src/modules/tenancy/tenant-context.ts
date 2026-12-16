import {
  normalizeHostname,
  resolveTenantDomain,
  type TenantDomainLookup,
} from "./tenant-domain";
export interface TenantContext {
  readonly tenantId: string;
  readonly hostname: string;
}

export type TenantContextResolution =
  | { readonly kind: "resolved"; readonly context: TenantContext }
  | { readonly kind: "not-found" }
  | { readonly kind: "unavailable" };

/** Resolve a request host through the existing persisted domain lookup. */
export async function resolveTenantContext(
  host: string | null,
  lookup: TenantDomainLookup,
): Promise<TenantContextResolution> {
  if (!host) return { kind: "not-found" };

  let hostname: string;
  try {
    hostname = normalizeHostname(host);
  } catch {
    return { kind: "not-found" };
  }

  try {
    const resolution = await resolveTenantDomain(hostname, lookup);
    if (resolution.status === 404) return { kind: "not-found" };
    return {
      kind: "resolved",
      context: {
        tenantId: resolution.tenantId,
        hostname: resolution.hostname,
      },
    };
  } catch {
    // Fail closed without exposing database or hostname parsing details.
    return { kind: "unavailable" };
  }
}

export class TenantContextUnavailableError extends Error {
  constructor() {
    super("Tenant context is unavailable");
    this.name = "TenantContextUnavailableError";
  }
}
