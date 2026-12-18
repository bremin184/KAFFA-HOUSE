import type { Prisma } from "@/generated/prisma/client";
import { hashPassword } from "../../modules/identity/security";
import { assertSafeSeedDatabaseUrl } from "./seed-database-target";

const DEMO_STAFF_ACCOUNTS = [
  {
    identifier: "manager@kaffa-house.invalid",
    role: "MANAGER" as const,
  },
  {
    identifier: "staff@kaffa-house.invalid",
    role: "STAFF" as const,
  },
] as const;

export interface DemoStaffSeedConfig {
  readonly databaseUrl: URL;
  readonly managerPassword: string;
  readonly staffPassword: string;
}

export function getDemoStaffSeedConfig(
  env: Record<string, string | undefined>,
): DemoStaffSeedConfig {
  if (env.NODE_ENV === "production") {
    throw new Error("Demo staff seeding is disabled in production");
  }
  if (env.DEMO_MODE !== "true") {
    throw new Error("DEMO_MODE=true is required to seed demo staff");
  }

  const databaseUrl = assertDatabaseUrl(env.DATABASE_URL);
  const managerPassword = requirePassword(
    env.DEMO_STAFF_MANAGER_PASSWORD,
    "DEMO_STAFF_MANAGER_PASSWORD",
  );
  const staffPassword = requirePassword(
    env.DEMO_STAFF_PASSWORD,
    "DEMO_STAFF_PASSWORD",
  );
  return { databaseUrl, managerPassword, staffPassword };
}

function assertDatabaseUrl(connectionString: string | undefined): URL {
  // Keep the existing allow-list as the sole authority for seed database targets.
  return assertSafeSeedDatabaseUrl(connectionString);
}

function requirePassword(value: string | undefined, name: string): string {
  if (!value || value.length < 16 || value.length > 1_024) {
    throw new Error(`${name} must contain 16 to 1024 characters`);
  }
  return value;
}

export async function seedDemoStaffMemberships(
  transaction: Prisma.TransactionClient,
  tenantId: string,
  config: Pick<DemoStaffSeedConfig, "managerPassword" | "staffPassword">,
): Promise<void> {
  const tenant = await transaction.tenant.findUnique({
    where: { id: tenantId },
    select: { isDemo: true },
  });
  if (!tenant?.isDemo) {
    throw new Error("Demo staff can only be attached to a demo tenant");
  }

  await transaction.$queryRaw<Array<{ acquired: boolean }>>`
    SELECT pg_advisory_xact_lock(hashtextextended('kaffa-house-demo-staff-seed', 0)) IS NULL AS acquired
  `;

  const passwords: Record<
    (typeof DEMO_STAFF_ACCOUNTS)[number]["role"],
    string
  > = {
    MANAGER: config.managerPassword,
    STAFF: config.staffPassword,
  };
  for (const account of DEMO_STAFF_ACCOUNTS) {
    const identity = await transaction.authIdentity.findUnique({
      where: {
        kind_identifier: {
          kind: "EMAIL_PASSWORD",
          identifier: account.identifier,
        },
      },
      select: {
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
    });

    if (identity) {
      const membership = identity.user.memberships[0];
      if (
        identity.user.isDemo &&
        identity.passwordHash &&
        membership?.role === account.role &&
        membership.active
      ) {
        continue;
      }
      throw new Error("Existing fictional staff identity conflicts with seed");
    }

    const passwordHash = await hashPassword(passwords[account.role]);
    await transaction.user.create({
      data: {
        isDemo: true,
        identities: {
          create: {
            kind: "EMAIL_PASSWORD",
            identifier: account.identifier,
            passwordHash,
          },
        },
        memberships: {
          create: {
            tenantId,
            role: account.role,
            active: true,
          },
        },
      },
    });
  }
}
