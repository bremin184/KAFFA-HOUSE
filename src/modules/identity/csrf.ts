import { getEnv } from "@/shared/config/env";
import type { TenantContext } from "@/modules/tenancy/tenant-context";

/** Require an exact same-origin browser request for every state-changing route. */
export function hasTrustedOrigin(
  request: Request,
  tenant: TenantContext,
): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;

  try {
    const source = new URL(origin);
    const configuredProtocol = new URL(getEnv().APP_BASE_URL).protocol;
    const target = new URL(`${configuredProtocol}//${host}`);
    return (
      source.origin === origin &&
      source.protocol === configuredProtocol &&
      source.host.toLowerCase() === target.host.toLowerCase() &&
      source.hostname.toLowerCase() === tenant.hostname.toLowerCase() &&
      source.username === "" &&
      source.password === "" &&
      source.pathname === "/" &&
      source.search === "" &&
      source.hash === ""
    );
  } catch {
    return false;
  }
}
