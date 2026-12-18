import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
} from "@playwright/test";
import { PrismaClient } from "../../src/generated/prisma/client";
import { hashPassword } from "../../src/modules/identity/security";
import { parseTestDatabaseUrl } from "../../src/shared/database/test-database-target";

const host = "kaffa.localhost:3100";
const staffPassword = "task-015-staff-password-only-for-tests-93!";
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

function headers(cookie?: string, csrf?: string, hostname = host) {
  return {
    host: hostname,
    origin: `http://${hostname}`,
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

async function authenticateStaff(request: APIRequestContext) {
  const tenant = await database().tenant.findUniqueOrThrow({
    where: { slug: "kaffa-house" },
    select: { id: true },
  });
  const email = `staff-${randomUUID()}@example.test`;
  await database().user.create({
    data: {
      identities: {
        create: {
          kind: "EMAIL_PASSWORD",
          identifier: email,
          passwordHash: await hashPassword(staffPassword),
        },
      },
      memberships: { create: { tenantId: tenant.id, type: "STAFF" } },
    },
  });
  const login = await request.post("/api/auth/password/login", {
    headers: headers(),
    data: { email, password: staffPassword },
  });
  expect(login.status()).toBe(200);
  const setCookie = login.headers()["set-cookie"] ?? "";
  const session = setCookie.match(
    /(?:^|[,\r\n]\s*)kh_session=([^;,\r\n]+)/,
  )?.[1];
  const csrf = setCookie.match(/(?:^|[,\r\n]\s*)kh_csrf=([^;,\r\n]+)/)?.[1];
  if (!session || !csrf)
    throw new Error("Staff sign-in omitted session cookies");
  return { cookie: `kh_session=${session}; kh_csrf=${csrf}`, csrf };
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
  const customerContext = await playwrightRequest.newContext({
    baseURL: "http://127.0.0.1:3100",
  });
  const otherCustomerContext = await playwrightRequest.newContext({
    baseURL: "http://127.0.0.1:3100",
  });
  let customer: Awaited<ReturnType<typeof authenticateCustomer>>;
  let otherCustomer: Awaited<ReturnType<typeof authenticateCustomer>>;
  try {
    customer = await authenticateCustomer(customerContext);
    otherCustomer = await authenticateCustomer(otherCustomerContext);
  } finally {
    await Promise.all([
      customerContext.dispose(),
      otherCustomerContext.dispose(),
    ]);
  }
  await database().customerProfile.create({
    data: {
      tenantId: (
        await database().tenant.findUniqueOrThrow({
          where: { slug: "kaffa-house" },
          select: { id: true },
        })
      ).id,
      userId: otherCustomer.userId,
      displayName: "Private customer B",
    },
  });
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

  const substitutedRead = await request.get(
    `/api/customer/account/profile?userId=${otherCustomer.userId}`,
    { headers: headers(customer.cookie) },
  );
  expect(await substitutedRead.json()).toEqual({
    displayName: "Synthetic customer",
  });
  const substitutedWrite = await request.patch(
    "/api/customer/account/profile",
    {
      headers: headers(customer.cookie, customer.csrf),
      data: {
        displayName: "Injected profile",
        userId: otherCustomer.userId,
      },
    },
  );
  expect(substitutedWrite.status()).toBe(400);
  expect(
    await database().customerProfile.findUnique({
      where: {
        tenantId_userId: {
          tenantId: (
            await database().tenant.findUniqueOrThrow({
              where: { slug: "kaffa-house" },
              select: { id: true },
            })
          ).id,
          userId: otherCustomer.userId,
        },
      },
      select: { displayName: true },
    }),
  ).toEqual({ displayName: "Private customer B" });

  const invalidCsrf = await request.patch("/api/customer/account/profile", {
    headers: headers(customer.cookie, "invalid-csrf"),
    data: { displayName: "Should not persist" },
  });
  expect(invalidCsrf.status()).toBe(403);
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
  const consent = (await history.json()) as {
    purpose: string;
    disclosureVersion: string;
    disclosureStatus: string;
    history: Array<{
      purpose: string;
      channel: string;
      granted: boolean;
      policyVersion: string;
      recordedAt: string;
    }>;
  };
  expect(consent).toMatchObject({
    purpose: "MARKETING_COMMUNICATIONS",
    disclosureVersion: "pending-owner-approval-v1",
    disclosureStatus: "PENDING_OWNER_APPROVAL",
  });
  const events = consent.history;
  expect(events).toHaveLength(2);
  expect(events.map((event) => event.granted)).toEqual([false, true]);
  expect(
    events.every(
      (event) =>
        event.purpose === "MARKETING_COMMUNICATIONS" &&
        event.policyVersion === "pending-owner-approval-v1" &&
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

test("concurrent grant and withdrawal both appear in sequence order", async ({
  request,
}) => {
  const customer = await authenticateCustomer(request);
  const [grant, withdrawal] = await Promise.all([
    request.post("/api/customer/account/consents", {
      headers: headers(customer.cookie, customer.csrf),
      data: { marketing: { email: true } },
    }),
    request.post("/api/customer/account/consents", {
      headers: headers(customer.cookie, customer.csrf),
      data: { marketing: { email: false } },
    }),
  ]);
  expect(grant.status()).toBe(200);
  expect(withdrawal.status()).toBe(200);

  const events = await database().customerConsentEvent.findMany({
    where: { userId: customer.userId, channel: "EMAIL" },
    orderBy: { sequence: "asc" },
    select: { sequence: true, granted: true },
  });
  expect(events).toHaveLength(2);
  expect(events[0]!.sequence).toBeLessThan(events[1]!.sequence);
  expect(new Set(events.map((event) => event.sequence.toString())).size).toBe(
    2,
  );

  const effective = await request.get("/api/customer/account/settings", {
    headers: headers(customer.cookie),
  });
  expect((await effective.json()).marketing.EMAIL).toBe(events.at(-1)!.granted);
});

test("a tenant-A session cannot access an existing tenant-B customer", async ({
  request,
}) => {
  const customerA = await authenticateCustomer(request);
  const tenantB = await database().tenant.create({
    data: {
      name: "Synthetic Tenant B",
      slug: `task-015-${randomUUID()}`,
    },
    select: { id: true },
  });
  const hostnameB = `customer-${randomUUID()}.localhost:3100`;
  await database().tenantDomain.create({
    data: { tenantId: tenantB.id, hostname: hostnameB.split(":")[0]! },
  });
  const customerB = await database().user.create({
    data: {
      memberships: {
        create: { tenantId: tenantB.id, type: "CUSTOMER" },
      },
    },
    select: { id: true },
  });
  await database().customerProfile.create({
    data: {
      tenantId: tenantB.id,
      userId: customerB.id,
      displayName: "Private tenant B customer",
    },
  });

  const response = await request.get(
    `/api/customer/account/profile?userId=${customerB.id}`,
    { headers: headers(customerA.cookie, undefined, hostnameB) },
  );
  expect(response.status()).toBe(401);
  expect(await response.json()).toMatchObject({
    error: { code: "UNAUTHENTICATED", message: "Authentication required" },
  });
});

test("staff sessions cannot use customer account APIs", async ({ request }) => {
  const staff = await authenticateStaff(request);
  const response = await request.get("/api/customer/account", {
    headers: headers(staff.cookie),
  });
  expect(response.status()).toBe(403);
  expect(await response.json()).toMatchObject({
    error: { code: "FORBIDDEN", message: "Customer access required" },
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
  for (const granted of [true, false]) {
    const consent = await request.post("/api/customer/account/consents", {
      headers: headers(customer.cookie, customer.csrf),
      data: { marketing: { email: granted } },
    });
    expect(consent.status()).toBe(200);
  }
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

  const blockedMutation = await request.patch(
    "/api/customer/account/settings",
    {
      headers: headers(customer.cookie, customer.csrf),
      data: { marketing: { email: true } },
    },
  );
  expect(blockedMutation.status()).toBe(401);

  await database().tenantMembership.update({
    where: {
      tenantId_userId: { tenantId: tenant.id, userId: customer.userId },
    },
    data: { active: true },
  });
  const reactivated = await request.get("/api/customer/account", {
    headers: headers(customer.cookie),
  });
  expect(reactivated.status()).toBe(200);
  expect((await reactivated.json()).settings.marketing.EMAIL).toBe(false);
  const history = await request.get("/api/customer/account/consents", {
    headers: headers(customer.cookie),
  });
  const consent = await history.json();
  expect(
    consent.history.map((event: { granted: boolean }) => event.granted),
  ).toEqual([false, true]);
});
