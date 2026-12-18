import { PrismaPg } from "@prisma/adapter-pg";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { PrismaClient } from "../../src/generated/prisma/client";
import { parseTestDatabaseUrl } from "../../src/shared/database/test-database-target";

const host = "kaffa.localhost:3100";
let prisma: PrismaClient | undefined;
const challengeIds: string[] = [];

function database(): PrismaClient {
  if (!prisma) {
    const databaseUrl = parseTestDatabaseUrl(process.env.DATABASE_URL);
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: databaseUrl.toString() }),
    });
  }
  return prisma;
}

function headers(cookie?: string, csrf?: string) {
  return {
    host,
    origin: `http://${host}`,
    ...(cookie ? { cookie } : {}),
    ...(csrf ? { "x-csrf-token": csrf } : {}),
  };
}

async function authenticateCustomer(request: APIRequestContext) {
  const tenant = await database().tenant.findUnique({
    where: { slug: "kaffa-house" },
    select: { id: true },
  });
  if (!tenant) throw new Error("The test tenant is missing");
  const phone = `+2547${Math.floor(Math.random() * 100_000_000)
    .toString()
    .padStart(8, "0")}`;
  const user = await database().user.create({
    data: {
      identities: {
        create: {
          kind: "PHONE_OTP",
          identifier: phone,
          verifiedAt: new Date(),
        },
      },
      memberships: { create: { tenantId: tenant.id, type: "CUSTOMER" } },
    },
    select: { id: true },
  });
  const requested = await request.post("/api/auth/otp/request", {
    headers: headers(),
    data: { phoneNumber: phone, purpose: "CUSTOMER_AUTHENTICATION" },
  });
  expect(requested.status()).toBe(202);
  const challenge = (await requested.json()) as {
    challengeId: string;
    developmentCode?: string;
  };
  challengeIds.push(challenge.challengeId);
  expect(challenge.developmentCode).toMatch(/^\d{6}$/);
  const verified = await request.post("/api/auth/otp/verify", {
    headers: headers(),
    data: {
      challengeId: challenge.challengeId,
      phoneNumber: phone,
      code: challenge.developmentCode,
      purpose: "CUSTOMER_AUTHENTICATION",
    },
  });
  expect(verified.status()).toBe(200);
  const setCookie = verified.headers()["set-cookie"] ?? "";
  const session = setCookie.match(
    /(?:^|[,\r\n]\s*)kh_session=([^;,\r\n]+)/,
  )?.[1];
  const csrf = setCookie.match(/(?:^|[,\r\n]\s*)kh_csrf=([^;,\r\n]+)/)?.[1];
  if (!session || !csrf)
    throw new Error("Customer sign-in omitted session cookies");
  return {
    userId: user.id,
    cookie: `kh_session=${session}; kh_csrf=${csrf}`,
    csrf,
  };
}

test.afterAll(async () => {
  if (!prisma) return;
  await prisma.otpChallenge.deleteMany({ where: { id: { in: challengeIds } } });
  // Consent events are intentionally immutable. The guarded test DB reset cleans
  // these synthetic test fixtures between runs.
  await prisma.$disconnect();
});

test("customer profile is HTTP-authenticated, tenant-scoped and rejects mass assignment", async ({
  request,
}) => {
  const customer = await authenticateCustomer(request);
  const account = await request.get(
    "/api/customer/account?tenantId=00000000-0000-0000-0000-000000000001",
    { headers: headers(customer.cookie) },
  );
  expect(account.status()).toBe(200);
  expect(await account.json()).toMatchObject({
    membership: { status: "ACTIVE" },
    profile: { displayName: null },
  });

  const unsupported = await request.patch("/api/customer/account/profile", {
    headers: headers(customer.cookie, customer.csrf),
    data: {
      displayName: "Synthetic customer",
      email: "not-accepted@example.test",
    },
  });
  expect(unsupported.status()).toBe(400);
  const update = await request.patch("/api/customer/account/profile", {
    headers: headers(customer.cookie, customer.csrf),
    data: { displayName: "Synthetic customer" },
  });
  expect(update.status()).toBe(200);
  expect(await update.json()).toEqual({ displayName: "Synthetic customer" });

  const ownProfile = await request.get("/api/customer/account/profile", {
    headers: headers(customer.cookie),
  });
  expect(await ownProfile.json()).toEqual({
    displayName: "Synthetic customer",
  });
  expect(
    await database().customerProfile.count({
      where: { userId: customer.userId },
    }),
  ).toBe(1);
});

test("marketing consent grant and withdrawal retain versioned timestamped history", async ({
  request,
}) => {
  const customer = await authenticateCustomer(request);
  for (const granted of [true, false]) {
    const response = await request.post("/api/customer/account/consents", {
      headers: headers(customer.cookie, customer.csrf),
      data: { marketing: { email: granted } },
    });
    expect(response.status()).toBe(200);
  }
  const history = await request.get("/api/customer/account/consents", {
    headers: headers(customer.cookie),
  });
  const events = (await history.json()) as Array<{
    channel: string;
    granted: boolean;
    policyVersion: string;
    recordedAt: string;
  }>;
  expect(events).toHaveLength(2);
  expect(events.map((event) => event.granted)).toEqual([false, true]);
  expect(
    events.every(
      (event) =>
        event.policyVersion === "marketing-v1" &&
        !Number.isNaN(Date.parse(event.recordedAt)),
    ),
  ).toBe(true);

  const settings = await request.get("/api/customer/account/settings", {
    headers: headers(customer.cookie),
  });
  expect(await settings.json()).toMatchObject({
    marketing: { EMAIL: false, SMS: false, WHATSAPP: false },
  });
});

test("unauthenticated account requests remain denied even with a tenant ID parameter", async ({
  request,
}) => {
  const response = await request.get(
    "/api/customer/account?tenantId=00000000-0000-0000-0000-000000000001",
    { headers: headers() },
  );
  expect(response.status()).toBe(401);
  expect(await response.json()).toMatchObject({
    error: { code: "UNAUTHENTICATED" },
  });
});

test("an inactive membership cannot access customer account operations", async ({
  request,
}) => {
  const customer = await authenticateCustomer(request);
  const tenant = await database().tenant.findUniqueOrThrow({
    where: { slug: "kaffa-house" },
    select: { id: true },
  });
  await database().tenantMembership.update({
    where: {
      tenantId_userId: { tenantId: tenant.id, userId: customer.userId },
    },
    data: { active: false },
  });
  const response = await request.get("/api/customer/account", {
    headers: headers(customer.cookie),
  });
  expect(response.status()).toBe(401);
});
