import { describe, expect, it } from "vitest";
import {
  assertEphemeralTestService,
  assertLocalDockerEndpoint,
  assertTestContainerIdentity,
} from "../../scripts/db-test-reset";
import {
  hasProductModels,
  isLocalBootstrapDatabaseUrl,
  isPrismaEmptyMigrationState,
} from "../../scripts/db-migrate-status";
import { parseTestDatabaseUrl } from "../../src/shared/database/test-database-target";

describe("integration database target guard", () => {
  it("accepts only the isolated local test database URL", () => {
    expect(
      parseTestDatabaseUrl(
        "postgresql://kaffa:kaffa_test@127.0.0.1:5433/kaffa_test",
      ).pathname,
    ).toBe("/kaffa_test");
  });

  it.each([
    undefined,
    "not-a-url",
    "postgresql://kaffa:secret@localhost:5432/kaffa_dev",
    "postgresql://kaffa:secret@localhost:5433/production",
    "postgresql://kaffa:secret@db.example.com:5433/kaffa_test",
  ])("rejects unsafe or missing target %s", (connectionString) => {
    expect(() => parseTestDatabaseUrl(connectionString)).toThrow();
  });

  it("limits empty-migration status handling to known local bootstrap databases", () => {
    expect(
      isLocalBootstrapDatabaseUrl(
        "postgresql://kaffa:secret@localhost:5432/kaffa_dev",
      ),
    ).toBe(true);
    expect(
      isLocalBootstrapDatabaseUrl(
        "postgresql://kaffa:secret@localhost:5433/kaffa_test",
      ),
    ).toBe(true);
    expect(
      isLocalBootstrapDatabaseUrl(
        "postgresql://kaffa:secret@db.example.com:5432/kaffa_dev",
      ),
    ).toBe(false);
    expect(
      isLocalBootstrapDatabaseUrl(
        "postgresql://kaffa:secret@localhost:5433/production",
      ),
    ).toBe(false);
  });

  it("recognizes only the explicit Prisma empty-schema state", () => {
    expect(hasProductModels("model Tenant {\n id String\n}")).toBe(true);
    expect(
      hasProductModels('generator client {\n provider = "prisma-client"\n}'),
    ).toBe(false);
    expect(
      isPrismaEmptyMigrationState(
        "The current database is not managed by Prisma Migrate.\nNo migration found in prisma/migrations",
      ),
    ).toBe(true);
    expect(isPrismaEmptyMigrationState("Connection refused")).toBe(false);
  });
});

describe("test database reset guard", () => {
  const safeConfig = {
    services: {
      db_test: {
        image: "postgres:16",
        environment: { POSTGRES_DB: "kaffa_test" },
        tmpfs: ["/var/lib/postgresql/data"],
        volumes: [],
        ports: [{ target: 5432, published: "5433", protocol: "tcp" }],
        healthcheck: { test: ["CMD-SHELL", "pg_isready"] },
      },
    },
  };

  it("accepts the isolated ephemeral PostgreSQL service", () => {
    expect(() => assertEphemeralTestService(safeConfig)).not.toThrow();
  });

  it("rejects persistent volumes and unexpected database names", () => {
    expect(() =>
      assertEphemeralTestService({
        services: {
          db_test: {
            ...safeConfig.services.db_test,
            volumes: ["test-data:/var/lib/postgresql/data"],
          },
        },
      }),
    ).toThrow(/Refusing reset/);
    expect(() =>
      assertEphemeralTestService({
        services: {
          db_test: {
            ...safeConfig.services.db_test,
            environment: { POSTGRES_DB: "kaffa_dev" },
          },
        },
      }),
    ).toThrow(/Refusing reset/);
  });

  it("allows local Docker endpoints and rejects remote contexts", () => {
    expect(() =>
      assertLocalDockerEndpoint("npipe:////./pipe/docker_engine"),
    ).not.toThrow();
    expect(() =>
      assertLocalDockerEndpoint("unix:///var/run/docker.sock"),
    ).not.toThrow();
    expect(() => assertLocalDockerEndpoint("tcp://remote-host:2376")).toThrow(
      /local Docker engine/,
    );
  });

  it("accepts only the expected Compose-owned tmpfs container", () => {
    expect(() =>
      assertTestContainerIdentity(
        {
          "com.docker.compose.project": "kaffa_house",
          "com.docker.compose.service": "db_test",
        },
        { "/var/lib/postgresql/data": "" },
      ),
    ).not.toThrow();
    expect(() =>
      assertTestContainerIdentity(
        {
          "com.docker.compose.project": "other-project",
          "com.docker.compose.service": "db_test",
        },
        { "/var/lib/postgresql/data": "rw" },
      ),
    ).toThrow(/Refusing reset/);
  });
});
