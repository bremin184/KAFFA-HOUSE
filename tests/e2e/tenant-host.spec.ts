import { expect, test } from "@playwright/test";

test("a persisted hostname serves the tenant page", async ({ request }) => {
  const response = await request.get("/", {
    headers: { host: "kaffa.localhost:3100" },
  });

  expect(response.status()).toBe(200);
  expect(await response.text()).toContain("Kaffa House");
});

test("unknown and malformed hosts receive the generic not-found response", async ({
  request,
}) => {
  const unknown = await request.get("/", {
    headers: { host: "unknown.localhost:3100" },
  });
  const malformed = await request.get("/", {
    headers: { host: "bad..localhost:3100" },
  });

  expect(unknown.status()).toBe(404);
  expect(malformed.status()).toBe(404);
});

test("untrusted tenant and forwarded-host headers cannot override Host", async ({
  request,
}) => {
  const response = await request.get("/", {
    headers: {
      host: "kaffa.localhost:3100",
      "x-tenant-id": "attacker-selected-tenant",
      "x-kaffa-tenant-id": "attacker-selected-tenant",
      "x-forwarded-host": "unknown.localhost:3100",
    },
  });

  expect(response.status()).toBe(200);
});
