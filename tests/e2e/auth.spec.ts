import { createHash, randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { PrismaClient } from "../../src/generated/prisma/client";
import { hashPassword } from "../../src/modules/identity/security";
import { parseTestDatabaseUrl } from "../../src/shared/database/test-database-target";

const host = "kaffa.localhost:3100";
const password = "example-only-password-93!";
let prisma: PrismaClient | undefined;
const userIds: string[] = [];
const challengeIds: string[] = [];
const extraTenantIds: string[] = [];

function database(): PrismaClient {
  if (!prisma) {
    const databaseUrl = parseTestDatabaseUrl(process.env.DATABASE_URL);
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: databaseUrl.toString() }),
    });
  }
  return prisma;
}

function headers(hostname = host, sourceOrigin = `http://${hostname}`) {
  return { host: hostname, origin: sourceOrigin };
}

async function demoTenantId(): Promise<string> {
  const tenant = await database().tenant.findUnique({
    where: { slug: "kaffa-house" },
    select: { id: true },
  });
  if (!tenant) throw new Error("The test database demo tenant is missing");
  return tenant.id;
}

function randomKenyanNumber(): string {
  return `+2547${Math.floor(Math.random() * 100_000_000)
    .toString()
    .padStart(8, "0")}`;
}

async function createIdentity(input: {
  tenantId: string;
  type: "CUSTOMER" | "STAFF";
  identityKind: "EMAIL_PASSWORD" | "PHONE_OTP";
  identifier: string;
  isDemo?: boolean;
  withPassword?: boolean;
}): Promise<string> {
  const user = await database().user.create({
    data: {
      isDemo: input.isDemo ?? false,
      identities: {
        create: {
          kind: input.identityKind,
          identifier: input.identifier,
          ...(input.withPassword
            ? { passwordHash: await hashPassword(password) }
            : {}),
          ...(input.identityKind === "PHONE_OTP"
            ? { verifiedAt: new Date() }
            : {}),
        },
      },
      memberships: {
        create: { tenantId: input.tenantId, type: input.type },
      },
    },
    select: { id: true },
  });
  userIds.push(user.id);
  return user.id;
}

async function requestOtp(
  request: APIRequestContext,
  phoneNumber: string,
): Promise<{ challengeId: string; developmentCode: string }> {
  const response = await request.post("/api/auth/otp/request", {
    headers: headers(),
    data: { phoneNumber },
  });
  expect(response.status()).toBe(202);
  const body = (await response.json()) as {
    challengeId: string;
    developmentCode?: string;
  };
  expect(body.developmentCode).toMatch(/^\d{6}$/);
  challengeIds.push(body.challengeId);
  return {
    challengeId: body.challengeId,
    developmentCode: body.developmentCode!,
  };
}

function sessionCookie(
  response: Awaited<ReturnType<APIRequestContext["post"]>>,
): string {
  const setCookie = response.headers()["set-cookie"] ?? "";
  const token = setCookie.match(/(?:^|[,\r\n]\s*)kh_session=([^;,\r\n]+)/)?.[1];
  if (!token)
    throw new Error("Authentication response omitted the session cookie");
  return token;
}

function csrfCookie(
  response: Awaited<ReturnType<APIRequestContext["post"]>>,
): string {
  const setCookie = response.headers()["set-cookie"] ?? "";
  const token = setCookie.match(/(?:^|[,\r\n]\s*)kh_csrf=([^;,\r\n]+)/)?.[1];
  if (!token)
    throw new Error("Authentication response omitted the CSRF cookie");
  return token;
}

test.afterAll(async () => {
  if (!prisma) return;
  await prisma.otpChallenge.deleteMany({ where: { id: { in: challengeIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.tenantDomain.deleteMany({
    where: { tenantId: { in: extraTenantIds } },
  });
  await prisma.tenant.deleteMany({ where: { id: { in: extraTenantIds } } });
  await prisma.$disconnect();
});

test("staff password login creates a DB-backed HttpOnly session and logout revokes it", async ({
  request,
}) => {
  const tenantId = await demoTenantId();
  const email = `staff-${randomUUID()}@example.test`;
  await createIdentity({
    tenantId,
    type: "STAFF",
    identityKind: "EMAIL_PASSWORD",
    identifier: email,
    withPassword: true,
  });

  const login = await request.post("/api/auth/password/login", {
    headers: headers(),
    data: { email: email.toUpperCase(), password },
  });
  expect(login.status()).toBe(200);
  expect(login.headers()["set-cookie"]).toContain("kh_session=");
  expect(login.headers()["set-cookie"]).toContain("HttpOnly");
  expect(login.headers()["set-cookie"]).toMatch(/samesite=lax/i);
  expect(login.headers()["cache-control"]).toBe("no-store");

  const token = sessionCookie(login);
  const sessionHash = await database().authSession.findUnique({
    where: { tokenHash: createHash("sha256").update(token).digest("hex") },
    select: { tokenHash: true, revokedAt: true },
  });
  expect(sessionHash).toMatchObject({ revokedAt: null });
  expect(sessionHash?.tokenHash).not.toBe(token);

  const rotation = await request.post("/api/auth/password/login", {
    headers: { ...headers(), cookie: `kh_session=${token}` },
    data: { email, password },
  });
  expect(rotation.status()).toBe(200);
  const rotatedToken = sessionCookie(rotation);
  const rotatedCsrf = csrfCookie(rotation);
  const oldSession = await database().authSession.findUnique({
    where: { tokenHash: createHash("sha256").update(token).digest("hex") },
    select: { revokedAt: true },
  });
  expect(oldSession?.revokedAt).not.toBeNull();
  expect(
    (
      await request.get("/api/auth/session", {
        headers: { host, cookie: `kh_session=${token}` },
      })
    ).status(),
  ).toBe(401);

  const authenticated = await request.get("/api/auth/session", {
    headers: { host, cookie: `kh_session=${rotatedToken}` },
  });
  expect(authenticated.status()).toBe(200);
  expect(await authenticated.json()).toMatchObject({
    authenticated: true,
    membershipType: "STAFF",
  });

  const logout = await request.post("/api/auth/logout", {
    headers: {
      ...headers(),
      cookie: `kh_session=${rotatedToken}; kh_csrf=${rotatedCsrf}`,
      "x-csrf-token": rotatedCsrf,
    },
  });
  expect(logout.status()).toBe(204);
  expect(logout.headers()["set-cookie"]).toContain("Max-Age=0");
  const revoked = await database().authSession.findUnique({
    where: {
      tokenHash: createHash("sha256").update(rotatedToken).digest("hex"),
    },
    select: { revokedAt: true },
  });
  expect(revoked?.revokedAt).not.toBeNull();
  expect(
    (
      await request.get("/api/auth/session", {
        headers: { host, cookie: `kh_session=${rotatedToken}` },
      })
    ).status(),
  ).toBe(401);
});

test("password login gives the same generic denial for unknown accounts and wrong passwords", async ({
  request,
}) => {
  const tenantId = await demoTenantId();
  const knownEmail = `staff-${randomUUID()}@example.test`;
  await createIdentity({
    tenantId,
    type: "STAFF",
    identityKind: "EMAIL_PASSWORD",
    identifier: knownEmail,
    withPassword: true,
  });

  const wrongPassword = await request.post("/api/auth/password/login", {
    headers: headers(),
    data: { email: knownEmail, password: "incorrect password" },
  });
  const unknownUser = await request.post("/api/auth/password/login", {
    headers: headers(),
    data: { email: `missing-${randomUUID()}@example.test`, password },
  });
  expect(wrongPassword.status()).toBe(401);
  expect(unknownUser.status()).toBe(401);
  expect(await wrongPassword.json()).toMatchObject({
    error: { code: "UNAUTHENTICATED", message: "Invalid credentials" },
  });
  expect(await unknownUser.json()).toMatchObject({
    error: { code: "UNAUTHENTICATED", message: "Invalid credentials" },
  });
});

test("demo customer password authentication is unavailable when demo mode is false", async ({
  request,
}) => {
  const tenantId = await demoTenantId();
  const email = `demo-${randomUUID()}@example.test`;
  await createIdentity({
    tenantId,
    type: "CUSTOMER",
    identityKind: "EMAIL_PASSWORD",
    identifier: email,
    isDemo: true,
    withPassword: true,
  });
  const response = await request.post("/api/auth/password/login", {
    headers: headers(),
    data: { email, password },
  });
  expect(response.status()).toBe(401);
});

test("duplicate phone identities are prevented without account linking", async () => {
  const tenantId = await demoTenantId();
  const phoneNumber = randomKenyanNumber();
  await createIdentity({
    tenantId,
    type: "CUSTOMER",
    identityKind: "PHONE_OTP",
    identifier: phoneNumber,
  });

  await expect(
    createIdentity({
      tenantId,
      type: "CUSTOMER",
      identityKind: "PHONE_OTP",
      identifier: phoneNumber,
    }),
  ).rejects.toThrow();
  expect(
    await database().authIdentity.count({
      where: { kind: "PHONE_OTP", identifier: phoneNumber },
    }),
  ).toBe(1);
});

test("valid OTP authenticates once; replay fails and CSRF is required for logout", async ({
  request,
}) => {
  const tenantId = await demoTenantId();
  const phoneNumber = randomKenyanNumber();
  await createIdentity({
    tenantId,
    type: "CUSTOMER",
    identityKind: "PHONE_OTP",
    identifier: phoneNumber,
  });
  const otp = await requestOtp(request, phoneNumber);
  const payload = {
    challengeId: otp.challengeId,
    phoneNumber,
    code: otp.developmentCode,
    purpose: "CUSTOMER_AUTHENTICATION",
  };

  const verified = await request.post("/api/auth/otp/verify", {
    headers: headers(),
    data: payload,
  });
  expect(verified.status()).toBe(200);
  expect(verified.headers()["set-cookie"]).toContain("HttpOnly");
  const token = sessionCookie(verified);
  const csrf = csrfCookie(verified);

  const replay = await request.post("/api/auth/otp/verify", {
    headers: headers(),
    data: payload,
  });
  expect(replay.status()).toBe(401);

  const rejectedLogout = await request.post("/api/auth/logout", {
    headers: {
      ...headers(),
      cookie: `kh_session=${token}; kh_csrf=${csrf}`,
    },
  });
  expect(rejectedLogout.status()).toBe(403);

  const logout = await request.post("/api/auth/logout", {
    headers: {
      ...headers(),
      cookie: `kh_session=${token}; kh_csrf=${csrf}`,
      "x-csrf-token": csrf,
    },
  });
  expect(logout.status()).toBe(204);
});

test("OTP expiry, purpose mismatch, resend cooldown and brute-force limits are enforced", async ({
  request,
}) => {
  const tenantId = await demoTenantId();
  const expiredPhone = randomKenyanNumber();
  await createIdentity({
    tenantId,
    type: "CUSTOMER",
    identityKind: "PHONE_OTP",
    identifier: expiredPhone,
  });
  const expiredOtp = await requestOtp(request, expiredPhone);
  await database().otpChallenge.update({
    where: { id: expiredOtp.challengeId },
    data: {
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1_000),
      expiresAt: new Date(Date.now() - 1_000),
    },
  });
  const expired = await request.post("/api/auth/otp/verify", {
    headers: headers(),
    data: {
      challengeId: expiredOtp.challengeId,
      phoneNumber: expiredPhone,
      code: expiredOtp.developmentCode,
      purpose: "CUSTOMER_AUTHENTICATION",
    },
  });
  expect(expired.status()).toBe(401);

  const purposePhone = randomKenyanNumber();
  await createIdentity({
    tenantId,
    type: "CUSTOMER",
    identityKind: "PHONE_OTP",
    identifier: purposePhone,
  });
  const purposeOtp = await requestOtp(request, purposePhone);
  const wrongPurpose = await request.post("/api/auth/otp/verify", {
    headers: headers(),
    data: {
      challengeId: purposeOtp.challengeId,
      phoneNumber: purposePhone,
      code: purposeOtp.developmentCode,
      purpose: "CONTACT_CHANGE",
    },
  });
  expect(wrongPurpose.status()).toBe(401);
  const matchingPurpose = await request.post("/api/auth/otp/verify", {
    headers: headers(),
    data: {
      challengeId: purposeOtp.challengeId,
      phoneNumber: purposePhone,
      code: purposeOtp.developmentCode,
      purpose: "CUSTOMER_AUTHENTICATION",
    },
  });
  expect(matchingPurpose.status()).toBe(200);

  const cooldownPhone = randomKenyanNumber();
  await requestOtp(request, cooldownPhone);
  const resend = await request.post("/api/auth/otp/request", {
    headers: headers(),
    data: { phoneNumber: cooldownPhone },
  });
  expect(resend.status()).toBe(429);

  const bruteForcePhone = randomKenyanNumber();
  await createIdentity({
    tenantId,
    type: "CUSTOMER",
    identityKind: "PHONE_OTP",
    identifier: bruteForcePhone,
  });
  const bruteForceOtp = await requestOtp(request, bruteForcePhone);
  const invalidCode =
    bruteForceOtp.developmentCode === "000000" ? "000001" : "000000";
  const results = [];
  for (let attempt = 0; attempt < 6; attempt += 1) {
    results.push(
      await request.post("/api/auth/otp/verify", {
        headers: headers(),
        data: {
          challengeId: bruteForceOtp.challengeId,
          phoneNumber: bruteForcePhone,
          code: invalidCode,
          purpose: "CUSTOMER_AUTHENTICATION",
        },
      }),
    );
  }
  expect(results.slice(0, 5).every((result) => result.status() === 401)).toBe(
    true,
  );
  expect(results[5].status()).toBe(429);
});

test("simultaneous verification requests can consume an OTP only once", async ({
  request,
}) => {
  const tenantId = await demoTenantId();
  const phoneNumber = randomKenyanNumber();
  await createIdentity({
    tenantId,
    type: "CUSTOMER",
    identityKind: "PHONE_OTP",
    identifier: phoneNumber,
  });
  const otp = await requestOtp(request, phoneNumber);
  const data = {
    challengeId: otp.challengeId,
    phoneNumber,
    code: otp.developmentCode,
    purpose: "CUSTOMER_AUTHENTICATION",
  };
  const responses = await Promise.all([
    request.post("/api/auth/otp/verify", { headers: headers(), data }),
    request.post("/api/auth/otp/verify", { headers: headers(), data }),
  ]);
  expect(responses.map((response) => response.status()).sort()).toEqual([
    200, 401,
  ]);
});

test("simultaneous OTP requests obey the resend cooldown", async ({
  request,
}) => {
  const phoneNumber = randomKenyanNumber();
  const responses = await Promise.all([
    request.post("/api/auth/otp/request", {
      headers: headers(),
      data: { phoneNumber },
    }),
    request.post("/api/auth/otp/request", {
      headers: headers(),
      data: { phoneNumber },
    }),
  ]);
  expect(responses.map((response) => response.status()).sort()).toEqual([
    202, 429,
  ]);
  const accepted = responses.find((response) => response.status() === 202);
  const body = (await accepted?.json()) as { challengeId?: string };
  if (body.challengeId) challengeIds.push(body.challengeId);
});

test("valid sessions are bound to their tenant and expired or revoked sessions fail", async ({
  request,
}) => {
  const primaryTenantId = await demoTenantId();
  const tenantSlug = `task014-${randomUUID()}`;
  const domain = `${tenantSlug}.localhost`;
  const secondTenant = await database().tenant.create({
    data: {
      name: "Temporary Test Tenant",
      slug: tenantSlug,
      domains: { create: { hostname: domain } },
    },
    select: { id: true },
  });
  extraTenantIds.push(secondTenant.id);
  const email = `staff-${randomUUID()}@example.test`;
  await createIdentity({
    tenantId: secondTenant.id,
    type: "STAFF",
    identityKind: "EMAIL_PASSWORD",
    identifier: email,
    withPassword: true,
  });

  const login = await request.post("/api/auth/password/login", {
    headers: headers(`${domain}:3100`),
    data: { email, password },
  });
  expect(login.status()).toBe(200);
  const token = sessionCookie(login);
  const csrf = csrfCookie(login);

  const crossTenant = await request.get("/api/auth/session", {
    headers: { host, cookie: `kh_session=${token}` },
  });
  expect(crossTenant.status()).toBe(401);

  const tenantOverride = await request.post("/api/auth/password/login", {
    headers: {
      ...headers(),
      "x-tenant-id": secondTenant.id,
    },
    data: { email, password, tenantId: secondTenant.id },
  });
  expect(tenantOverride.status()).toBe(401);

  const tokenHash = createHash("sha256").update(token).digest("hex");
  await database().authSession.update({
    where: { tokenHash },
    data: {
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1_000),
      expiresAt: new Date(Date.now() - 1_000),
    },
  });
  const expired = await request.get("/api/auth/session", {
    headers: { host: `${domain}:3100`, cookie: `kh_session=${token}` },
  });
  expect(expired.status()).toBe(401);

  const secondLogin = await request.post("/api/auth/password/login", {
    headers: headers(`${domain}:3100`),
    data: { email, password },
  });
  const secondToken = sessionCookie(secondLogin);
  const secondHash = createHash("sha256").update(secondToken).digest("hex");
  await database().authSession.update({
    where: { tokenHash: secondHash },
    data: { revokedAt: new Date() },
  });
  const revoked = await request.get("/api/auth/session", {
    headers: { host: `${domain}:3100`, cookie: `kh_session=${secondToken}` },
  });
  expect(revoked.status()).toBe(401);
  expect(primaryTenantId).not.toBe(secondTenant.id);
  expect(csrf.length).toBeGreaterThan(20);
});

test("state-changing auth requests reject cross-origin and missing-origin requests", async ({
  request,
}) => {
  const body = { phoneNumber: randomKenyanNumber() };
  const crossOrigin = await request.post("/api/auth/otp/request", {
    headers: headers(host, "https://attacker.example"),
    data: body,
  });
  const missingOrigin = await request.post("/api/auth/otp/request", {
    headers: { host },
    data: body,
  });
  expect(crossOrigin.status()).toBe(403);
  expect(missingOrigin.status()).toBe(403);
});
