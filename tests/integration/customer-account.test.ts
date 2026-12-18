import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseTestDatabaseUrl } from "../../src/shared/database/test-database-target";

let client: Client;

describe("customer profile and consent persistence", () => {
  beforeAll(async () => {
    const databaseUrl = parseTestDatabaseUrl(process.env.DATABASE_URL);
    client = new Client({ connectionString: databaseUrl.toString() });
    await client.connect();
  });

  afterAll(async () => {
    if (client) await client.end();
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
        "INSERT INTO tenant_memberships (tenant_id, user_id, type) VALUES ($1, $2, 'CUSTOMER')",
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
});
