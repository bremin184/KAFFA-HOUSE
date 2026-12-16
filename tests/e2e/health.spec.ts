import { expect, test } from "@playwright/test";

test("health endpoint reports the walking skeleton as ready", async ({
  request,
}) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBeTruthy();
  await expect(response).toBeOK();
  expect(await response.json()).toEqual({
    status: "ok",
    service: "kaffa-house",
  });
});

test("health endpoint remains platform-level for an unknown host", async ({
  request,
}) => {
  const response = await request.get("/api/health", {
    headers: { host: "unknown.localhost:3100" },
  });

  expect(response.status()).toBe(200);
  await expect(response.json()).resolves.toMatchObject({ status: "ok" });
});
