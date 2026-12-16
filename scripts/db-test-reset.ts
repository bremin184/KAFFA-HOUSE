import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const projectName = "kaffa_house";
const composeFile = "compose.yaml";
const serviceName = "db_test";
const dataDirectory = "/var/lib/postgresql/data";

type ComposeService = {
  image?: string;
  environment?: Record<string, string>;
  tmpfs?: string[];
  volumes?: unknown[];
  ports?: Array<{ target?: number; published?: string; protocol?: string }>;
  healthcheck?: { test?: unknown[] };
};

type ComposeConfig = { services?: Record<string, ComposeService> };

function runDocker(args: string[], capture = false): string {
  try {
    return execFileSync("docker", args, {
      encoding: "utf8",
      stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
    }).trim();
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Docker command failed: ${detail}`);
  }
}

export function assertLocalDockerEndpoint(host: string | undefined): void {
  if (!host || !(host.startsWith("npipe://") || host.startsWith("unix://"))) {
    throw new Error(
      "Test reset is allowed only on a local Docker engine (npipe:// or unix:// context)",
    );
  }
}

export function assertEphemeralTestService(config: ComposeConfig): void {
  const service = config.services?.[serviceName];
  const tmpfs = service?.tmpfs ?? [];
  const ports = service?.ports ?? [];
  const hasTestPort = ports.some(
    (port) =>
      port.target === 5432 &&
      port.published === "5433" &&
      (port.protocol ?? "tcp") === "tcp",
  );

  if (
    !service ||
    service.image !== "postgres:16" ||
    service.environment?.POSTGRES_DB !== "kaffa_test" ||
    !tmpfs.some((mount) => mount.split(":", 1)[0] === dataDirectory) ||
    (service.volumes?.length ?? 0) > 0 ||
    !hasTestPort ||
    !service.healthcheck?.test?.length
  ) {
    throw new Error(
      "Refusing reset: db_test must be the isolated kaffa_test PostgreSQL service on tmpfs with no persistent volumes",
    );
  }
}

export function assertTestContainerIdentity(
  labels: Record<string, string> | undefined,
  tmpfs: Record<string, string> | undefined,
): void {
  if (
    !labels ||
    !tmpfs ||
    labels["com.docker.compose.project"] !== projectName ||
    labels["com.docker.compose.service"] !== serviceName ||
    !Object.hasOwn(tmpfs, dataDirectory)
  ) {
    throw new Error(
      "Refusing reset: existing container labels or tmpfs configuration do not match the isolated db_test service",
    );
  }
}

function compose(...args: string[]): string {
  return runDocker(
    ["compose", "--file", composeFile, "--project-name", projectName, ...args],
    true,
  );
}

function inspectExistingTestContainer(): void {
  const ids = compose("ps", "--all", "--quiet", serviceName)
    .split(/\s+/)
    .filter(Boolean);
  if (ids.length > 1) {
    throw new Error("Refusing reset: found more than one db_test container");
  }
  if (ids.length === 0) return;

  const inspect = JSON.parse(runDocker(["inspect", ids[0]!], true)) as Array<{
    Config?: { Labels?: Record<string, string> };
    HostConfig?: { Tmpfs?: Record<string, string> };
  }>;
  const container = inspect[0];
  assertTestContainerIdentity(
    container?.Config?.Labels,
    container?.HostConfig?.Tmpfs,
  );
}

async function waitUntilHealthy(timeoutMs = 60_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const id = compose("ps", "--all", "--quiet", serviceName);

    if (id) {
      const inspect = JSON.parse(runDocker(["inspect", id], true)) as Array<{
        State?: { Health?: { Status?: string }; Status?: string };
      }>;
      const state = inspect[0]?.State;
      if (state?.Health?.Status === "healthy") return;
      if (state?.Status === "exited" || state?.Status === "dead") {
        throw new Error("db_test exited before its health check passed");
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
  throw new Error("Timed out waiting for isolated db_test to become healthy");
}

export async function resetTestDatabase(): Promise<void> {
  const contexts = JSON.parse(
    runDocker(["context", "inspect"], true),
  ) as Array<{
    Endpoints?: { docker?: { Host?: string } };
  }>;
  assertLocalDockerEndpoint(contexts[0]?.Endpoints?.docker?.Host);

  const config = JSON.parse(
    compose("config", "--format", "json"),
  ) as ComposeConfig;
  assertEphemeralTestService(config);
  inspectExistingTestContainer();

  // This removes only the tmpfs-backed test service; the persistent db service and its volume remain untouched.
  compose("rm", "--stop", "--force", serviceName);
  compose("up", "--detach", serviceName);
  await waitUntilHealthy();
  console.info("Isolated db_test was recreated and is healthy.");
}

const invokedPath = process.argv[1];
if (invokedPath && import.meta.url === pathToFileURL(invokedPath).href) {
  resetTestDatabase().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
