import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const connectionString = process.env.DATABASE_URL;
const client = new Client({ connectionString });

describe("test PostgreSQL connection", () => {
  beforeAll(async () => {
    if (!connectionString)
      throw new Error("DATABASE_URL must point to the isolated test database");
    await client.connect();
  });

  afterAll(async () => {
    await client.end();
  });

  it("executes a query against the configured database", async () => {
    const result = await client.query<{ database_name: string }>(
      "SELECT current_database() AS database_name",
    );
    expect(result.rows[0]?.database_name).toBe("kaffa_test");
  });
});
