import "server-only";
import { getPrismaClient } from "@/shared/database/prisma";
import { normalizeHostname } from "./tenant-domain";

/** Look up one exact persisted host mapping; this does not enumerate tenants. */
export async function findTenantIdByHostname(host: string) {
  const hostname = normalizeHostname(host);
  return getPrismaClient().tenantDomain.findUnique({
    where: { hostname },
    select: { tenantId: true },
  });
}
