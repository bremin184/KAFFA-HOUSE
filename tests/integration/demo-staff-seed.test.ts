import { randomBytes } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "../../src/generated/prisma/client";
import { seedDemoStaffMemberships } from "../../src/shared/database/demo-staff-seed";
import { parseTestDatabaseUrl } from "../../src/shared/database/test-database-target";

let prisma: PrismaClient;
let tenantId: string;

describe("fictional demo staff seed in PostgreSQL", () => {
  beforeAll(async () => {
    const databaseUrl = parseTestDatabaseUrl(process.env.DATABASE_URL);
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: databaseUrl.toString() }),
    });
    const tenant = await prisma.tenant.findUniqueOrThrow({
      where: { slug: "kaffa-house" },
      select: { id: true, isDemo: true },
    });
    if (!tenant.isDemo) throw new Error("The fixture tenant is not demo data");
    tenantId = tenant.id;
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it("creates only fictional Manager/Staff identities and is idempotent", async () => {
    const config = {
      managerPassword: randomBytes(32).toString("hex"),
      staffPassword: randomBytes(32).toString("hex"),
    };
    await prisma.$transaction((transaction) =>
      seedDemoStaffMemberships(transaction, tenantId, config),
    );
    const first = await prisma.authIdentity.findMany({
      where: {
        kind: "EMAIL_PASSWORD",
        identifier: {
          in: ["manager@kaffa-house.invalid", "staff@kaffa-house.invalid"],
        },
      },
      select: {
        identifier: true,
        passwordHash: true,
        user: {
          select: {
            isDemo: true,
            memberships: {
              where: { tenantId },
              select: { role: true, active: true },
            },
          },
        },
      },
      orderBy: { identifier: "asc" },
    });
    expect(first).toHaveLength(2);
    expect(first.map((identity) => identity.identifier)).toEqual([
      "manager@kaffa-house.invalid",
      "staff@kaffa-house.invalid",
    ]);
    expect(
      first.every((identity) =>
        identity.passwordHash?.startsWith("$argon2id$"),
      ),
    ).toBe(true);
    expect(
      first.map((identity) => ({
        isDemo: identity.user.isDemo,
        membership: identity.user.memberships[0],
      })),
    ).toEqual([
      { isDemo: true, membership: { role: "MANAGER", active: true } },
      { isDemo: true, membership: { role: "STAFF", active: true } },
    ]);

    const identitiesBefore = await prisma.authIdentity.count({
      where: {
        kind: "EMAIL_PASSWORD",
        identifier: {
          in: ["manager@kaffa-house.invalid", "staff@kaffa-house.invalid"],
        },
      },
    });
    const membershipsBefore = await prisma.tenantMembership.count({
      where: {
        tenantId,
        user: {
          identities: {
            some: {
              kind: "EMAIL_PASSWORD",
              identifier: {
                in: [
                  "manager@kaffa-house.invalid",
                  "staff@kaffa-house.invalid",
                ],
              },
            },
          },
        },
      },
    });
    await prisma.$transaction((transaction) =>
      seedDemoStaffMemberships(transaction, tenantId, config),
    );
    expect(
      await prisma.authIdentity.count({
        where: {
          kind: "EMAIL_PASSWORD",
          identifier: {
            in: ["manager@kaffa-house.invalid", "staff@kaffa-house.invalid"],
          },
        },
      }),
    ).toBe(identitiesBefore);
    expect(
      await prisma.tenantMembership.count({
        where: {
          tenantId,
          user: {
            identities: {
              some: {
                kind: "EMAIL_PASSWORD",
                identifier: {
                  in: [
                    "manager@kaffa-house.invalid",
                    "staff@kaffa-house.invalid",
                  ],
                },
              },
            },
          },
        },
      }),
    ).toBe(membershipsBefore);
  });
});
