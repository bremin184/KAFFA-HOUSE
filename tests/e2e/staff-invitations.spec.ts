import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  expect,
  request as playwrightRequest,
  test,
  type APIRequestContext,
} from "@playwright/test";
import { PrismaClient } from "../../src/generated/prisma/client";
import {
  createStaffInvitationToken,
  digestStaffInvitationToken,
} from "../../src/modules/identity/invitation-security";
import { hashPassword } from "../../src/modules/identity/security";
import { parseTestDatabaseUrl } from "../../src/shared/database/test-database-target";

const host = "kaffa.localhost:3100";
const password = "task-016-existing-user-password-94!";
let prisma: PrismaClient | undefined;

function database(): PrismaClient {
  if (!prisma) {
    const databaseUrl = parseTestDatabaseUrl(process.env.DATABASE_URL);
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: databaseUrl.toString() }),
    });
  }
  return prisma;
}

function headers(hostname = host, cookie?: string, csrf?: string) {
  return {
    host: hostname,
    origin: `http://${hostname}`,
    ...(cookie ? { cookie } : {}),
    ...(csrf ? { "x-csrf-token": csrf } : {}),
  };
}

async function createActor(tenantId: string, role: "OWNER" | "MANAGER") {
  const email = `${role.toLowerCase()}-${randomUUID()}@example.test`;
  await database().user.create({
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
  });
  return email;
}

async function login(request: APIRequestContext, email: string) {
  const response = await request.post("/api/auth/password/login", {
    headers: headers(),
    data: { email, password },
  });
  expect(response.status()).toBe(200);
  const setCookie = response.headers()["set-cookie"] ?? "";
  const session = setCookie.match(
    /(?:^|[,\r\n]\s*)kh_session=([^;,\r\n]+)/,
  )?.[1];
  const csrf = setCookie.match(/(?:^|[,\r\n]\s*)kh_csrf=([^;,\r\n]+)/)?.[1];
  if (!session || !csrf) throw new Error("Login omitted session cookies");
  return { cookie: `kh_session=${session}; kh_csrf=${csrf}`, csrf };
}

function sessionCookie(response: {
  headers(): Record<string, string>;
}): string {
  const value = response.headers()["set-cookie"] ?? "";
  const token = value.match(/(?:^|[,\r\n]\s*)kh_session=([^;,\r\n]+)/)?.[1];
  if (!token)
    throw new Error("Invitation acceptance omitted its session cookie");
  return token;
}

test.afterAll(async () => {
  await prisma?.$disconnect();
});

test("Owner invitation route is tenant-authorized, masks metadata, and fails closed without delivery", async ({
  request,
}) => {
  const tenant = await database().tenant.findUniqueOrThrow({
    where: { slug: "kaffa-house" },
    select: { id: true },
  });
  const ownerEmail = await createActor(tenant.id, "OWNER");
  const managerEmail = await createActor(tenant.id, "MANAGER");
  const owner = await login(request, ownerEmail);
  const managerRequest = await playwrightRequest.newContext({
    baseURL: "http://127.0.0.1:3100",
  });
  try {
    const manager = await login(managerRequest, managerEmail);
    const managerResponse = await managerRequest.post(
      "/api/business/staff/invitations",
      {
        headers: headers(host, manager.cookie, manager.csrf),
        data: { email: `denied-${randomUUID()}@example.test`, role: "STAFF" },
      },
    );
    expect(managerResponse.status()).toBe(403);

    const invalidRole = await request.post("/api/business/staff/invitations", {
      headers: headers(host, owner.cookie, owner.csrf),
      data: { email: `invalid-${randomUUID()}@example.test`, role: "OWNER" },
    });
    expect(invalidRole.status()).toBe(400);

    const email = `safe-delivery-${randomUUID()}@example.test`;
    const failedDelivery = await request.post(
      "/api/business/staff/invitations",
      {
        headers: headers(host, owner.cookie, owner.csrf),
        data: { email, role: "MANAGER" },
      },
    );
    expect(failedDelivery.status()).toBe(503);
    const responseBody = await failedDelivery.text();
    expect(responseBody).not.toContain(email);
    expect(responseBody).not.toMatch(/[A-Za-z0-9_-]{43}/);
    const stored = await database().staffInvitation.findFirstOrThrow({
      where: { tenantId: tenant.id, normalizedEmail: email },
      select: { id: true, status: true, tokenDigest: true },
    });
    expect(stored.status).toBe("DELIVERY_FAILED");
    expect(stored.tokenDigest).toHaveLength(64);

    const listed = await request.get(
      "/api/business/staff/invitations?limit=50",
      {
        headers: headers(host, owner.cookie),
      },
    );
    expect(listed.status()).toBe(200);
    const listBody = await listed.text();
    expect(listBody).toContain(`${email[0]}***@example.test`);
    expect(listBody).not.toContain(email);
    expect(listBody).not.toContain(stored.tokenDigest);
  } finally {
    await managerRequest.dispose();
  }
});

test("existing global user accepts once on the invitation tenant and cannot use a cross-tenant token", async ({
  request,
}) => {
  const tenant = await database().tenant.findUniqueOrThrow({
    where: { slug: "kaffa-house" },
    select: { id: true },
  });
  const otherTenant = await database().tenant.create({
    data: {
      name: "Invitation Isolation Fixture",
      slug: `invite-e2e-${randomUUID()}`,
      isDemo: false,
    },
    select: { id: true },
  });
  const otherHostname = `invite-${randomUUID()}.localhost`;
  await database().tenantDomain.create({
    data: { tenantId: otherTenant.id, hostname: otherHostname },
  });
  const email = `existing-${randomUUID()}@example.test`;
  const user = await database().user.create({
    data: {
      identities: {
        create: {
          kind: "EMAIL_PASSWORD",
          identifier: email,
          passwordHash: await hashPassword(password),
        },
      },
      memberships: {
        create: { tenantId: otherTenant.id, role: "STAFF", active: true },
      },
    },
    select: { id: true },
  });
  const ownerEmail = await createActor(tenant.id, "OWNER");

  // Fixture delivery remains inside this test process; the raw token is never exposed by an API response.
  const token = createStaffInvitationToken();
  const invitation = await database().staffInvitation.create({
    data: {
      tenantId: tenant.id,
      normalizedEmail: email,
      role: "STAFF",
      tokenDigest: digestStaffInvitationToken(token),
      status: "DELIVERED",
      invitedByUserId: (
        await database().authIdentity.findUniqueOrThrow({
          where: {
            kind_identifier: { kind: "EMAIL_PASSWORD", identifier: ownerEmail },
          },
          select: { userId: true },
        })
      ).userId,
      issuedAt: new Date(Date.now() - 1000),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      deliveredAt: new Date(),
    },
    select: { id: true },
  });
  const ownerUserId = (
    await database().authIdentity.findUniqueOrThrow({
      where: {
        kind_identifier: { kind: "EMAIL_PASSWORD", identifier: ownerEmail },
      },
      select: { userId: true },
    })
  ).userId;
  await database().staffInvitationAuditEvent.createMany({
    data: [
      {
        tenantId: tenant.id,
        actorUserId: ownerUserId,
        invitationId: invitation.id,
        eventType: "INVITATION_CREATED",
        previousStatus: null,
        newStatus: "PENDING_DELIVERY",
        correlationId: randomUUID(),
      },
      {
        tenantId: tenant.id,
        actorUserId: ownerUserId,
        invitationId: invitation.id,
        eventType: "INVITATION_DELIVERED",
        previousStatus: "PENDING_DELIVERY",
        newStatus: "DELIVERED",
        correlationId: randomUUID(),
      },
    ],
  });

  const payload = { email, password, token };
  const crossTenant = await request.post("/api/staff/invitations/accept", {
    headers: headers(`${otherHostname}:3100`),
    data: payload,
  });
  expect(crossTenant.status()).toBe(400);
  expect(await crossTenant.json()).toMatchObject({
    error: { code: "INVITATION_INVALID", message: "Invitation is invalid" },
  });
  expect(
    await database().tenantMembership.count({
      where: { tenantId: tenant.id, userId: user.id },
    }),
  ).toBe(0);

  const accepted = await request.post("/api/staff/invitations/accept", {
    headers: headers(),
    data: payload,
  });
  expect(accepted.status()).toBe(200);
  expect(await accepted.json()).toEqual({ accepted: true });
  expect(accepted.headers()["cache-control"]).toBe("no-store");
  expect(accepted.headers()["set-cookie"]).toContain("HttpOnly");
  const session = sessionCookie(accepted);
  const authenticated = await request.get("/api/auth/session", {
    headers: headers(host, `kh_session=${session}`),
  });
  expect(authenticated.status()).toBe(200);
  expect(await authenticated.json()).toMatchObject({
    authenticated: true,
    membershipType: "STAFF",
  });
  expect(
    await database().authIdentity.count({
      where: { kind: "EMAIL_PASSWORD", identifier: email },
    }),
  ).toBe(1);
  expect(
    await database().tenantMembership.findUniqueOrThrow({
      where: { tenantId_userId: { tenantId: otherTenant.id, userId: user.id } },
      select: { role: true },
    }),
  ).toEqual({ role: "STAFF" });

  const replay = await request.post("/api/staff/invitations/accept", {
    headers: headers(),
    data: payload,
  });
  expect(replay.status()).toBe(400);
  expect(
    await database().staffInvitationAuditEvent.count({
      where: { invitationId: invitation.id, eventType: "INVITATION_ACCEPTED" },
    }),
  ).toBe(1);
});
