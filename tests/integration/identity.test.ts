import { randomBytes, randomUUID, createHash } from "node:crypto";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseTestDatabaseUrl } from "../../src/shared/database/test-database-target";

let client: Client;

describe("identity and session persistence", () => {
  beforeAll(async () => {
    const databaseUrl = parseTestDatabaseUrl(process.env.DATABASE_URL);
    client = new Client({ connectionString: databaseUrl.toString() });
    await client.connect();
  });

  afterAll(async () => {
    if (client) await client.end();
  });

  it("rejects duplicate global contact identities without linking users", async () => {
    const firstUserId = randomUUID();
    const secondUserId = randomUUID();
    const email = `identity-${randomUUID()}@example.test`;
    await client.query("BEGIN");
    try {
      await client.query(
        "INSERT INTO users (id, updated_at) VALUES ($1, now()), ($2, now())",
        [firstUserId, secondUserId],
      );
      await client.query(
        "INSERT INTO auth_identities (id, user_id, kind, identifier, password_hash) VALUES ($1, $2, 'EMAIL_PASSWORD', $3, $4)",
        [randomUUID(), firstUserId, email, "$argon2id$test-hash"],
      );
      await client.query("SAVEPOINT duplicate_identity");

      await expect(
        client.query(
          "INSERT INTO auth_identities (id, user_id, kind, identifier, password_hash) VALUES ($1, $2, 'EMAIL_PASSWORD', $3, $4)",
          [randomUUID(), secondUserId, email, "$argon2id$test-hash"],
        ),
      ).rejects.toMatchObject({ code: "23505" });
      await client.query("ROLLBACK TO SAVEPOINT duplicate_identity");
      const result = await client.query(
        "SELECT user_id FROM auth_identities WHERE kind = 'EMAIL_PASSWORD' AND identifier = $1",
        [email],
      );
      expect(result.rows).toHaveLength(1);
      expect(result.rows[0]?.user_id).toBe(firstUserId);
    } finally {
      await client.query("ROLLBACK");
    }
  });

  it("stores only session hashes and enforces the tenant membership foreign key", async () => {
    const userId = randomUUID();
    const otherTenantId = randomUUID();
    const sessionToken = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(sessionToken).digest("hex");
    const csrfHash = createHash("sha256").update(randomBytes(32)).digest("hex");
    const tenantResult = await client.query<{ id: string }>(
      "SELECT id FROM tenants WHERE slug = $1",
      ["kaffa-house"],
    );
    const tenantId = tenantResult.rows[0]?.id;
    if (!tenantId) throw new Error("The isolated test database is not seeded");

    await client.query("BEGIN");
    try {
      await client.query(
        "INSERT INTO users (id, updated_at) VALUES ($1, now())",
        [userId],
      );
      await client.query(
        "INSERT INTO tenant_memberships (tenant_id, user_id, role) VALUES ($1, $2, 'STAFF')",
        [tenantId, userId],
      );
      await client.query(
        "INSERT INTO tenants (id, name, slug, updated_at) VALUES ($1, $2, $3, now())",
        [
          otherTenantId,
          "Temporary Identity Test Tenant",
          `identity-test-${otherTenantId}`,
        ],
      );
      await client.query("SAVEPOINT wrong_tenant_session");
      await expect(
        client.query(
          "INSERT INTO auth_sessions (id, tenant_id, user_id, token_hash, csrf_token_hash, expires_at) VALUES ($1, $2, $3, $4, $5, now() + interval '1 hour')",
          [randomUUID(), otherTenantId, userId, tokenHash, csrfHash],
        ),
      ).rejects.toMatchObject({ code: "23503" });
      await client.query("ROLLBACK TO SAVEPOINT wrong_tenant_session");

      await client.query(
        "INSERT INTO auth_sessions (id, tenant_id, user_id, token_hash, csrf_token_hash, expires_at) VALUES ($1, $2, $3, $4, $5, now() + interval '1 hour')",
        [randomUUID(), tenantId, userId, tokenHash, csrfHash],
      );
      const stored = await client.query<{ token_hash: string }>(
        "SELECT token_hash FROM auth_sessions WHERE token_hash = $1",
        [tokenHash],
      );
      expect(stored.rows[0]?.token_hash).toBe(tokenHash);
      expect(stored.rows[0]?.token_hash).not.toBe(sessionToken);
    } finally {
      await client.query("ROLLBACK");
    }
  });

  it("enforces tenant-bound membership audit references and append-only history", async () => {
    const actorUserId = randomUUID();
    const targetUserId = randomUUID();
    const eventId = randomUUID();
    const tenantResult = await client.query<{ id: string }>(
      "SELECT id FROM tenants WHERE slug = $1",
      ["kaffa-house"],
    );
    const tenantId = tenantResult.rows[0]?.id;
    if (!tenantId) throw new Error("The isolated test database is not seeded");

    await client.query("BEGIN");
    try {
      await client.query(
        "INSERT INTO users (id, updated_at) VALUES ($1, now()), ($2, now())",
        [actorUserId, targetUserId],
      );
      await client.query(
        "INSERT INTO tenant_memberships (tenant_id, user_id, role) VALUES ($1, $2, 'OWNER'), ($1, $3, 'MANAGER')",
        [tenantId, actorUserId, targetUserId],
      );
      await client.query(
        `INSERT INTO membership_audit_events
          (id, tenant_id, actor_user_id, target_user_id, event_type, previous_role, new_role, previous_active, new_active, correlation_id)
         VALUES ($1, $2, $3, $4, 'MEMBERSHIP_DEACTIVATED', 'MANAGER', 'MANAGER', true, false, $5)`,
        [eventId, tenantId, actorUserId, targetUserId, randomUUID()],
      );

      await client.query("SAVEPOINT audit_update");
      await expect(
        client.query(
          "UPDATE membership_audit_events SET new_active = true WHERE id = $1",
          [eventId],
        ),
      ).rejects.toMatchObject({ code: "23514" });
      await client.query("ROLLBACK TO SAVEPOINT audit_update");

      await client.query("SAVEPOINT audit_delete");
      await expect(
        client.query("DELETE FROM membership_audit_events WHERE id = $1", [
          eventId,
        ]),
      ).rejects.toMatchObject({ code: "23514" });
      await client.query("ROLLBACK TO SAVEPOINT audit_delete");

      await client.query("SAVEPOINT audit_truncate");
      await expect(
        client.query("TRUNCATE TABLE membership_audit_events"),
      ).rejects.toMatchObject({ code: "23514" });
      await client.query("ROLLBACK TO SAVEPOINT audit_truncate");

      const retained = await client.query(
        "SELECT event_type FROM membership_audit_events WHERE id = $1 AND tenant_id = $2",
        [eventId, tenantId],
      );
      expect(retained.rows).toEqual([{ event_type: "MEMBERSHIP_DEACTIVATED" }]);
    } finally {
      await client.query("ROLLBACK");
    }
  });
});
