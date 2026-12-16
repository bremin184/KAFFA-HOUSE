import "dotenv/config";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { Client } from "pg";

const migrationsPath = resolve("prisma/migrations");
const schemaPath = resolve("prisma/schema.prisma");
const allowedLocalHosts = new Set(["localhost", "127.0.0.1", "::1"]);

export function isLocalBootstrapDatabaseUrl(connectionString: string): boolean {
  try {
    const url = new URL(connectionString);
    const hostname = url.hostname.replace(/^\[|\]$/g, "");
    const database = decodeURIComponent(url.pathname.slice(1));
    const allowedDatabasePort =
      (database === "kaffa_dev" && url.port === "5432") ||
      (database === "kaffa_test" && url.port === "5433");
    return (
      ["postgres:", "postgresql:"].includes(url.protocol) &&
      allowedLocalHosts.has(hostname) &&
      allowedDatabasePort
    );
  } catch {
    return false;
  }
}

export function hasMigrationSql(migrationsDirectory: string): boolean {
  return readdirSync(migrationsDirectory, { withFileTypes: true }).some(
    (entry) =>
      entry.isDirectory() &&
      readdirSync(resolve(migrationsDirectory, entry.name)).includes(
        "migration.sql",
      ),
  );
}

export function hasProductModels(schema: string): boolean {
  return /^\s*model\s+\w+\s*\{/m.test(schema);
}

export function isPrismaEmptyMigrationState(output: string): boolean {
  return (
    output.includes("The current database is not managed by Prisma Migrate.") &&
    output.includes("No migration found in prisma/migrations")
  );
}

async function isDatabaseEmpty(connectionString: string): Promise<boolean> {
  const client = new Client({ connectionString });
  try {
    await client.connect();
    const result = await client.query<{ product_table_count: string }>(`
      SELECT count(*)::text AS product_table_count
      FROM pg_catalog.pg_tables
      WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
        AND NOT (schemaname = 'public' AND tablename = '_prisma_migrations')
    `);
    const history = await client.query<{ exists: boolean }>(`
      SELECT to_regclass('public._prisma_migrations') IS NOT NULL AS exists
    `);
    return (
      result.rows[0]?.product_table_count === "0" &&
      history.rows[0]?.exists === false
    );
  } finally {
    await client.end().catch(() => undefined);
  }
}

async function main(): Promise<void> {
  const require = createRequire(import.meta.url);
  const prismaCli = require.resolve("prisma/build/index.js");
  const result = spawnSync(process.execPath, [prismaCli, "migrate", "status"], {
    encoding: "utf8",
    env: process.env,
  });

  if (result.error) throw result.error;
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
  if (result.status === 0) {
    process.stdout.write(output);
    return;
  }

  if (
    !hasMigrationSql(migrationsPath) &&
    !hasProductModels(readFileSync(schemaPath, "utf8")) &&
    isPrismaEmptyMigrationState(output) &&
    process.env.DIRECT_URL &&
    isLocalBootstrapDatabaseUrl(process.env.DIRECT_URL)
  ) {
    try {
      if (await isDatabaseEmpty(process.env.DIRECT_URL)) {
        console.info(
          "No product models or migrations exist yet; the local bootstrap database is empty by design.",
        );
        return;
      }
    } catch {
      // Preserve Prisma's non-zero status if the database cannot be safely inspected.
    }
  }

  process.stdout.write(result.stdout ?? "");
  process.stderr.write(result.stderr ?? "");
  process.exitCode = result.status ?? 1;
}

const invokedPath = process.argv[1];
if (invokedPath && import.meta.url === pathToFileURL(invokedPath).href) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
