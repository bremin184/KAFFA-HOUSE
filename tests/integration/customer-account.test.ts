import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "../../src/generated/prisma/client";
import {
  currentMarketingPreferences,
  recordMarketingPreferences,
} from "../../src/modules/customers/consent-store";
import { parseTestDatabaseUrl } from "../../src/shared/database/test-database-target";

let client: Client;
let prisma: PrismaClient;

describe("customer profile and consent persistence", () => {
  beforeAll(async () => {
    const databaseUrl = parseTestDatabaseUrl(process.env.DATABASE_URL);
    client = new Client({ connectionString: databaseUrl.toString() });
    await client.connect();
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: databaseUrl.toString() }),
    });
  });

  afterAll(async () => {
    if (client) await client.end();
    if (prisma) await prisma.$disconnect();
  });

  it("keeps profile and consent tenant-bound and preserves grant/withdrawal history", async () => {
    const tenant = await client.query<{ id: string }>(
      "SELECT id FROM tenants WHERE slug = 'kaffa-house'",
    );
    const tenantId = tenant.rows[0]?.id;
    if (!tenantId) throw new Error("The isolated test database is not seeded");
    const userId = randomUUID();
    const otherTenantId = randomUUID();
    await client.query("BEGIN");
    try {
      await client.query(
        "INSERT INTO users (id, updated_at) VALUES ($1, now())",
        [userId],
      );
      await client.query(
        "INSERT INTO tenant_memberships (tenant_id, user_id, role) VALUES ($1, $2, 'CUSTOMER')",
        [tenantId, userId],
      );
      await client.query(
        "INSERT INTO tenants (id, name, slug, updated_at) VALUES ($1, 'Customer Test', $2, now())",
        [otherTenantId, `customer-test-${otherTenantId}`],
      );
      await client.query(
        "INSERT INTO customer_profiles (tenant_id, user_id, display_name, updated_at) VALUES ($1, $2, 'Synthetic Customer', now())",
        [tenantId, userId],
      );
      await client.query(
        "INSERT INTO customer_consent_events (id, tenant_id, user_id, purpose, channel, granted, policy_version, recorded_at) VALUES ($1,$2,$3,'MARKETING_COMMUNICATIONS','EMAIL',true,'marketing-v1',now() - interval '1 minute'), ($4,$2,$3,'MARKETING_COMMUNICATIONS','EMAIL',false,'marketing-v1',now())",
        [randomUUID(), tenantId, userId, randomUUID()],
      );

      const events = await client.query<{ granted: boolean }>(
        "SELECT granted FROM customer_consent_events WHERE tenant_id=$1 AND user_id=$2 ORDER BY recorded_at, id",
        [tenantId, userId],
      );
      expect(events.rows.map((event) => event.granted)).toEqual([true, false]);
      await client.query("SAVEPOINT immutable_consent_event");
      await expect(
        client.query(
          "UPDATE customer_consent_events SET granted = true WHERE tenant_id=$1 AND user_id=$2",
          [tenantId, userId],
        ),
      ).rejects.toMatchObject({ code: "23514" });
      await client.query("ROLLBACK TO SAVEPOINT immutable_consent_event");
      await client.query("SAVEPOINT immutable_consent_event_delete");
      await expect(
        client.query(
          "DELETE FROM customer_consent_events WHERE tenant_id=$1 AND user_id=$2",
          [tenantId, userId],
        ),
      ).rejects.toMatchObject({ code: "23514" });
      await client.query(
        "ROLLBACK TO SAVEPOINT immutable_consent_event_delete",
      );
      await client.query("SAVEPOINT cross_tenant_profile");
      await expect(
        client.query(
          "INSERT INTO customer_profiles (tenant_id, user_id, updated_at) VALUES ($1,$2,now())",
          [otherTenantId, userId],
        ),
      ).rejects.toMatchObject({ code: "23503" });
      await client.query("ROLLBACK TO SAVEPOINT cross_tenant_profile");
      const profile = await client.query(
        "SELECT display_name FROM customer_profiles WHERE tenant_id=$1 AND user_id=$2",
        [tenantId, userId],
      );
      expect(profile.rows[0]?.display_name).toBe("Synthetic Customer");
    } finally {
      await client.query("ROLLBACK");
    }
  });

  it("serializes concurrent preference updates and rolls back failed event batches", async () => {
    const tenant = await prisma.tenant.findUnique({
      where: { slug: "kaffa-house" },
      select: { id: true },
    });
    if (!tenant) throw new Error("The isolated test database is not seeded");
    const user = await prisma.user.create({
      data: {
        memberships: {
          create: { tenantId: tenant.id, role: "CUSTOMER" },
        },
      },
      select: { id: true },
    });

    await client.query(`
      CREATE FUNCTION fail_customer_consent_sms_test() RETURNS trigger AS $$
      BEGIN
        IF NEW.channel = 'SMS' THEN
          RAISE EXCEPTION 'forced integration failure' USING ERRCODE = 'check_violation';
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);
    await client.query(`
      CREATE TRIGGER fail_customer_consent_sms_test
      BEFORE INSERT ON customer_consent_events
      FOR EACH ROW EXECUTE FUNCTION fail_customer_consent_sms_test()
    `);
    try {
      await expect(
        prisma.$transaction((transaction) =>
          recordMarketingPreferences(transaction, tenant.id, user.id, {
            EMAIL: true,
            SMS: true,
          }),
        ),
      ).rejects.toThrow();
    } finally {
      await client.query(
        "DROP TRIGGER IF EXISTS fail_customer_consent_sms_test ON customer_consent_events",
      );
      await client.query(
        "DROP FUNCTION IF EXISTS fail_customer_consent_sms_test()",
      );
    }

    expect(
      await prisma.customerConsentEvent.count({
        where: { tenantId: tenant.id, userId: user.id },
      }),
    ).toBe(0);

    await Promise.all([
      prisma.$transaction((transaction) =>
        recordMarketingPreferences(transaction, tenant.id, user.id, {
          EMAIL: true,
        }),
      ),
      prisma.$transaction((transaction) =>
        recordMarketingPreferences(transaction, tenant.id, user.id, {
          EMAIL: false,
        }),
      ),
    ]);

    const events = await prisma.customerConsentEvent.findMany({
      where: { tenantId: tenant.id, userId: user.id },
      orderBy: { sequence: "asc" },
      select: { sequence: true, channel: true, granted: true },
    });
    expect(events).toHaveLength(2);
    expect(events.every((event) => event.channel === "EMAIL")).toBe(true);
    expect(events.map((event) => event.granted).sort()).toEqual([false, true]);
    expect(events[0]!.sequence).toBeLessThan(events[1]!.sequence);
    expect(new Set(events.map((event) => event.sequence.toString())).size).toBe(
      2,
    );
    const latest = events.at(-1)!;
    expect(
      currentMarketingPreferences([...events].reverse()).marketing.EMAIL,
    ).toBe(latest.granted);
  });
});
