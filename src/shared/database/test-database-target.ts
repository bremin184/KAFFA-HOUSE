const expectedDatabaseName = "kaffa_test";
const expectedPort = "5433";
const allowedHosts = new Set(["localhost", "127.0.0.1", "::1"]);

/** Reject integration-test connection strings that could target a non-test DB. */
export function parseTestDatabaseUrl(
  connectionString: string | undefined,
): URL {
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL must point to the isolated kaffa_test database",
    );
  }

  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error("DATABASE_URL is not a valid PostgreSQL connection URL");
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  const databaseName = decodeURIComponent(url.pathname.slice(1));
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !allowedHosts.has(hostname) ||
    url.port !== expectedPort ||
    databaseName !== expectedDatabaseName
  ) {
    throw new Error(
      `Integration tests require localhost:${expectedPort}/${expectedDatabaseName}; refusing any other database target`,
    );
  }

  return url;
}
