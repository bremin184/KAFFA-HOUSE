import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseTestDatabaseUrl } from "../../src/shared/database/test-database-target";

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
});
