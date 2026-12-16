import "server-only";
import { headers } from "next/headers";
import { findTenantIdByHostname } from "./tenant-domain-repository";
import {
  resolveTenantContext,
  type TenantContextResolution,
} from "./tenant-context";

/** Read only Host; client tenant IDs and forwarded-host headers are ignored. */
export async function getTenantContext(): Promise<TenantContextResolution> {
  const requestHost = (await headers()).get("host");
  return resolveTenantContext(requestHost, findTenantIdByHostname);
}
