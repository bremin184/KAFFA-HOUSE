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
