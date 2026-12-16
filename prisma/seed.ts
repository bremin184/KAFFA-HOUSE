import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { normalizeHostname } from "../src/modules/tenancy/tenant-domain";
import { assertSafeSeedDatabaseUrl } from "../src/shared/database/seed-database-target";

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("The demo tenant seed is disabled in production");
  }
  const databaseUrl = assertSafeSeedDatabaseUrl(process.env.DATABASE_URL);
  const configuredHosts = (process.env.DEMO_HOSTS ?? "kaffa.localhost")
    .split(",")
    .map((hostname) => normalizeHostname(hostname));
  const hostnames = [...new Set(configuredHosts)];
  if (hostnames.length === 0) {
    throw new Error("At least one DEMO_HOSTS hostname is required");
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl.toString() }),
  });
  try {
    await prisma.$transaction(async (transaction) => {
      const tenant = await transaction.tenant.upsert({
        where: { slug: "kaffa-house" },
        create: { name: "Kaffa House", slug: "kaffa-house", isDemo: true },
        update: { name: "Kaffa House", isDemo: true },
        select: { id: true },
      });

      await transaction.tenantDomain.createMany({
        data: hostnames.map((hostname) => ({ tenantId: tenant.id, hostname })),
        skipDuplicates: true,
      });
      const domains = await transaction.tenantDomain.findMany({
        where: { hostname: { in: hostnames } },
        select: { hostname: true, tenantId: true },
      });
      if (
        domains.length !== hostnames.length ||
        domains.some((domain) => domain.tenantId !== tenant.id)
      ) {
        throw new Error(
          "A configured demo hostname is already assigned elsewhere",
        );
      }
    });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Demo tenant seed failed", error);
  process.exitCode = 1;
});
