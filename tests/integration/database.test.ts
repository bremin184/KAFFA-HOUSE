import { Client } from "pg";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseTestDatabaseUrl } from "../../src/shared/database/test-database-target";
import { resolveTenantDomain } from "../../src/modules/tenancy/tenant-domain";
import { resolveTenantContext } from "../../src/modules/tenancy/tenant-context";

let client: Client;

describe("test PostgreSQL connection", () => {
  beforeAll(async () => {
    const connectionString = parseTestDatabaseUrl(process.env.DATABASE_URL);
    client = new Client({ connectionString: connectionString.toString() });
    await client.connect();
  });

  afterAll(async () => {
    if (client) await client.end();
  });

  it("executes a query against the configured database", async () => {
    const result = await client.query<{ database_name: string }>(
      "SELECT current_database() AS database_name",
    );
    expect(result.rows[0]?.database_name).toBe("kaffa_test");
  });

  it("persists the fictional demo tenant and its configured host", async () => {
    const result = await client.query<{
      tenant_id: string;
      name: string;
      is_demo: boolean;
    }>(
      `SELECT t.id AS tenant_id, t.name, t.is_demo
       FROM tenants t
       JOIN tenant_domains d ON d.tenant_id = t.id
       WHERE t.slug = $1 AND d.hostname = $2`,
      ["kaffa-house", "kaffa.localhost"],
    );
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({
      name: "Kaffa House",
      is_demo: true,
    });
  });

  it("maps a known host and gives unknown hosts a generic 404 result", async () => {
    const tenantId = randomUUID();
    const hostname = `${randomUUID()}.test.localhost`;
    await client.query("BEGIN");
    try {
      await client.query(
        "INSERT INTO tenants (id, name, slug, is_demo, updated_at) VALUES ($1, $2, $3, false, now())",
        [tenantId, "Integration Fixture", `test-${tenantId}`],
      );
      await client.query(
        "INSERT INTO tenant_domains (id, tenant_id, hostname) VALUES ($1, $2, $3)",
        [randomUUID(), tenantId, hostname],
      );
      const lookup = async (candidate: string) => {
        const result = await client.query<{ tenant_id: string }>(
          "SELECT tenant_id FROM tenant_domains WHERE hostname = $1",
          [candidate],
        );
        const row = result.rows[0];
        return row ? { tenantId: row.tenant_id } : null;
      };
      await expect(resolveTenantDomain(hostname, lookup)).resolves.toEqual({
        status: 200,
        tenantId,
        hostname,
      });
      await expect(
        resolveTenantDomain("not-configured.localhost", lookup),
      ).resolves.toEqual({ status: 404 });
    } finally {
      await client.query("ROLLBACK");
    }
  });

  it("keeps concurrent contexts separate for two persisted tenants", async () => {
    const oneTenantId = randomUUID();
    const twoTenantId = randomUUID();
    const oneHostname = `${randomUUID()}.tenant.test`;
    const twoHostname = `${randomUUID()}.tenant.test`;
    await client.query("BEGIN");
    try {
      await client.query(
        "INSERT INTO tenants (id, name, slug, is_demo, updated_at) VALUES ($1, $2, $3, false, now()), ($4, $5, $6, false, now())",
        [
          oneTenantId,
          "Tenant One",
          `test-${oneTenantId}`,
          twoTenantId,
          "Tenant Two",
          `test-${twoTenantId}`,
        ],
      );
      await client.query(
        "INSERT INTO tenant_domains (id, tenant_id, hostname) VALUES ($1, $2, $3), ($4, $5, $6)",
        [
          randomUUID(),
          oneTenantId,
          oneHostname,
          randomUUID(),
          twoTenantId,
          twoHostname,
        ],
      );

      const lookup = async (hostname: string) => {
        const result = await client.query<{ tenant_id: string }>(
          "SELECT tenant_id FROM tenant_domains WHERE hostname = $1",
          [hostname],
        );
        const row = result.rows[0];
        return row ? { tenantId: row.tenant_id } : null;
      };
      const [one, two] = await Promise.all([
        resolveTenantContext(oneHostname, lookup),
        resolveTenantContext(twoHostname, lookup),
      ]);

      expect(one).toEqual({
        kind: "resolved",
        context: { tenantId: oneTenantId, hostname: oneHostname },
      });
      expect(two).toEqual({
        kind: "resolved",
        context: { tenantId: twoTenantId, hostname: twoHostname },
      });
    } finally {
      await client.query("ROLLBACK");
    }
  });
});
