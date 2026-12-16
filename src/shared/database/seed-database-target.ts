const allowedHosts = new Set(["localhost", "127.0.0.1", "::1"]);

/** Allow idempotent demo seeds only on the known local dev or isolated test DB. */
export function assertSafeSeedDatabaseUrl(
  connectionString: string | undefined,
): URL {
  if (!connectionString) {
    throw new Error("DATABASE_URL is required to seed the demo tenant");
  }

  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error("DATABASE_URL is not a valid PostgreSQL connection URL");
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  const database = decodeURIComponent(url.pathname.slice(1));
  const safeTarget =
    ["postgres:", "postgresql:"].includes(url.protocol) &&
    allowedHosts.has(hostname) &&
    ((url.port === "5432" && database === "kaffa_dev") ||
      (url.port === "5433" && database === "kaffa_test"));

  if (!safeTarget) {
    throw new Error(
      "Demo seeding is restricted to localhost kaffa_dev:5432 or kaffa_test:5433",
    );
  }
  return url;
}
