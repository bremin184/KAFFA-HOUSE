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
const password = "task-016-owner-test-password-93!";
let prisma: PrismaClient | undefined;
const requestContexts: APIRequestContext[] = [];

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

async function createBusinessIdentity(
  tenantId: string,
  role: "OWNER" | "MANAGER" | "STAFF",
) {
  const email = `${role.toLowerCase()}-${randomUUID()}@example.test`;
  const user = await database().user.create({
    data: {
      identities: {
        create: {
          kind: "EMAIL_PASSWORD",
          identifier: email,
          passwordHash: await hashPassword(password),
        },
      },
      memberships: { create: { tenantId, role, active: true } },
    },
    select: { id: true },
  });
  return { userId: user.id, email };
}

async function login(request: APIRequestContext, email: string) {
  const response = await request.post("/api/auth/password/login", {
    headers: headers(),
    data: { email, password },
  });
  expect(response.status()).toBe(200);
  const setCookie = response.headers()["set-cookie"] ?? "";
  const session = setCookie.match(
    /(?:^|[,{\r\n]\s*)kh_session=([^;,\r\n]+)/,
  )?.[1];
  const csrf = setCookie.match(/(?:^|[,{\r\n]\s*)kh_csrf=([^;,\r\n]+)/)?.[1];
  if (!session || !csrf) throw new Error("Login omitted session cookies");
  return { cookie: `kh_session=${session}; kh_csrf=${csrf}`, csrf };
}

test.afterAll(async () => {
  await Promise.all(requestContexts.map((context) => context.dispose()));
  await prisma?.$disconnect();
});

test("Owner membership operations are tenant-scoped, audited, and revoke sessions", async ({
  request,
}) => {
  const tenant = await database().tenant.findUniqueOrThrow({
    where: { slug: "kaffa-house" },
    select: { id: true },
  });
  const owner = await createBusinessIdentity(tenant.id, "OWNER");
  const manager = await createBusinessIdentity(tenant.id, "MANAGER");
  const otherStaff = await createBusinessIdentity(tenant.id, "STAFF");
  const ownerSession = await login(request, owner.email);
  const managerRequest = await playwrightRequest.newContext({
    baseURL: "http://127.0.0.1:3100",
  });
  requestContexts.push(managerRequest);
  const managerSession = await login(managerRequest, manager.email);

  const managerAttempt = await managerRequest.patch(
    `/api/business/memberships/${otherStaff.userId}`,
    {
      headers: headers(managerSession.cookie, managerSession.csrf),
      data: { role: "MANAGER" },
    },
  );
  expect(managerAttempt.status()).toBe(403);

  const otherTenant = await database().tenant.create({
    data: {
      name: "Authorization Isolation Fixture",
      slug: `authorization-${randomUUID()}`,
      isDemo: false,
    },
    select: { id: true },
  });
  const foreignStaff = await createBusinessIdentity(otherTenant.id, "STAFF");
  const crossTenantAttempt = await request.patch(
    `/api/business/memberships/${foreignStaff.userId}`,
    {
      headers: headers(ownerSession.cookie, ownerSession.csrf),
      data: { active: false },
    },
  );
  expect(crossTenantAttempt.status()).toBe(404);
  expect(
    await database().tenantMembership.findUniqueOrThrow({
      where: {
        tenantId_userId: {
          tenantId: otherTenant.id,
          userId: foreignStaff.userId,
        },
      },
      select: { active: true },
    }),
  ).toEqual({ active: true });

  const ownerPromotionAttempt = await request.patch(
    `/api/business/memberships/${otherStaff.userId}`,
    {
      headers: headers(ownerSession.cookie, ownerSession.csrf),
      data: { role: "OWNER" },
    },
  );
  expect(ownerPromotionAttempt.status()).toBe(400);

  const roleChanged = await request.patch(
    `/api/business/memberships/${manager.userId}`,
    {
      headers: headers(ownerSession.cookie, ownerSession.csrf),
      data: { role: "STAFF" },
    },
  );
  expect(roleChanged.status()).toBe(200);
  expect(await roleChanged.json()).toEqual({ role: "STAFF", active: true });
  expect(
    (
      await managerRequest.get("/api/auth/session", {
        headers: headers(managerSession.cookie),
      })
    ).status(),
  ).toBe(401);

  const freshStaffSession = await login(managerRequest, manager.email);
  const deactivated = await request.patch(
    `/api/business/memberships/${manager.userId}`,
    {
      headers: headers(ownerSession.cookie, ownerSession.csrf),
      data: { active: false },
    },
  );
  expect(deactivated.status()).toBe(200);
  expect(await deactivated.json()).toEqual({ role: "STAFF", active: false });
  expect(
    (
      await managerRequest.get("/api/auth/session", {
        headers: headers(freshStaffSession.cookie),
      })
    ).status(),
  ).toBe(401);

  const reactivated = await request.patch(
    `/api/business/memberships/${manager.userId}`,
    {
      headers: headers(ownerSession.cookie, ownerSession.csrf),
      data: { active: true },
    },
  );
  expect(reactivated.status()).toBe(200);
  expect(await reactivated.json()).toEqual({ role: "STAFF", active: true });
  expect(
    (
      await managerRequest.get("/api/auth/session", {
        headers: headers(managerSession.cookie),
      })
    ).status(),
  ).toBe(401);

  const reauthenticatedStaff = await login(managerRequest, manager.email);
  const freshSessionResponse = await managerRequest.get("/api/auth/session", {
    headers: headers(reauthenticatedStaff.cookie),
  });
  expect(freshSessionResponse.status()).toBe(200);
  expect(await freshSessionResponse.json()).toMatchObject({
    authenticated: true,
    membershipType: "STAFF",
  });

  const events = await database().membershipAuditEvent.findMany({
    where: { tenantId: tenant.id, targetUserId: manager.userId },
    orderBy: { occurredAt: "asc" },
    select: {
      eventType: true,
      previousRole: true,
      newRole: true,
      previousActive: true,
      newActive: true,
    },
  });
  expect(events).toHaveLength(3);
  expect(events).toEqual(
    expect.arrayContaining([
      {
        eventType: "MEMBERSHIP_ROLE_CHANGED",
        previousRole: "MANAGER",
        newRole: "STAFF",
        previousActive: true,
        newActive: true,
      },
      {
        eventType: "MEMBERSHIP_DEACTIVATED",
        previousRole: "STAFF",
        newRole: "STAFF",
        previousActive: true,
        newActive: false,
      },
      {
        eventType: "MEMBERSHIP_ACTIVATED",
        previousRole: "STAFF",
        newRole: "STAFF",
        previousActive: false,
        newActive: true,
      },
    ]),
  );
});
