import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "../../src/generated/prisma/client";
import type {
  StaffInvitationDelivery,
  StaffInvitationDeliveryPort,
} from "../../src/modules/identity/invitation-delivery";
import {
  handleCreateStaffInvitation,
  handleResendStaffInvitation,
} from "../../src/modules/identity/staff-invitation-routes";
import { POST as acceptInvitation } from "../../src/app/api/staff/invitations/accept/route";
import { POST as revokeInvitation } from "../../src/app/api/business/staff/invitations/[invitationId]/revoke/route";
import {
  createSessionToken,
  hashPassword,
  hashSessionToken,
  keyedHash,
} from "../../src/modules/identity/security";
import { parseTestDatabaseUrl } from "../../src/shared/database/test-database-target";

const routeContext = vi.hoisted(() => ({ tenantId: "" }));
vi.mock("../../src/modules/tenancy/server-tenant-context", () => ({
  getTenantContext: async () => ({
    kind: "resolved",
    context: { tenantId: routeContext.tenantId, hostname: "kaffa.localhost" },
  }),
}));

class MemoryDelivery implements StaffInvitationDeliveryPort {
  readonly messages: StaffInvitationDelivery[] = [];
  shouldFail = false;

  async deliver(message: StaffInvitationDelivery): Promise<void> {
    this.messages.push(message);
    if (this.shouldFail) throw new Error("private mail sink failure");
  }
}

const existingPassword = "route-existing-identity-password-94!";
let prisma: PrismaClient;
let tenantId: string;
let ownerCookie: string;
let csrfToken: string;

function ownerHeaders() {
  return {
    host: "kaffa.localhost:3000",
    origin: "http://kaffa.localhost:3000",
    cookie: `kh_session=${ownerCookie}; kh_csrf=${csrfToken}`,
    "x-csrf-token": csrfToken,
    "content-type": "application/json",
  };
}

function ownerRequest(path: string, body?: unknown): NextRequest {
  return new NextRequest(`http://kaffa.localhost:3000${path}`, {
    method: "POST",
    headers: ownerHeaders(),
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

function acceptanceRequest(email: string, token: string): NextRequest {
  return new NextRequest(
    "http://kaffa.localhost:3000/api/staff/invitations/accept",
    {
      method: "POST",
      headers: {
        host: "kaffa.localhost:3000",
        origin: "http://kaffa.localhost:3000",
        "content-type": "application/json",
      },
      body: JSON.stringify({ email, password: existingPassword, token }),
    },
  );
}

async function createExistingIdentity(email: string) {
  const user = await prisma.user.create({
    data: {
      identities: {
        create: {
          kind: "EMAIL_PASSWORD",
          identifier: email,
          passwordHash: await hashPassword(existingPassword),
        },
      },
    },
    select: { id: true },
  });
  return user.id;
}

describe("staff invitation HTTP handlers in PostgreSQL", () => {
  beforeAll(async () => {
    process.env.SESSION_SECRET ??=
      "task-016-route-test-session-secret-32-bytes";
    const databaseUrl = parseTestDatabaseUrl(process.env.DATABASE_URL);
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: databaseUrl.toString() }),
    });
    const tenant = await prisma.tenant.findUniqueOrThrow({
      where: { slug: "kaffa-house" },
      select: { id: true },
    });
    tenantId = tenant.id;
    routeContext.tenantId = tenantId;

    const user = await prisma.user.create({
      data: {
        memberships: { create: { tenantId, role: "OWNER", active: true } },
      },
      select: { id: true },
    });
    const sessionToken = createSessionToken();
    csrfToken = createSessionToken();
    await prisma.authSession.create({
      data: {
        tenantId,
        userId: user.id,
        tokenHash: hashSessionToken(sessionToken),
        csrfTokenHash: keyedHash(
          `csrf:${csrfToken}`,
          process.env.SESSION_SECRET,
        ),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    ownerCookie = sessionToken;
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it("issues, delivers, resends, accepts an existing identity, and revokes through HTTP handlers", async () => {
    const email = `route-${randomUUID()}@example.test`;
    const existingUserId = await createExistingIdentity(email);
    const firstDelivery = new MemoryDelivery();
    const issueResponse = await handleCreateStaffInvitation(
      ownerRequest("/api/business/staff/invitations", { email, role: "STAFF" }),
      firstDelivery,
    );
    expect(issueResponse.status).toBe(201);
    const issueBody = await issueResponse.json();
    expect(issueBody.status).toBe("DELIVERED");
    expect(JSON.stringify(issueBody)).not.toContain(
      firstDelivery.messages[0]!.token,
    );

    const firstId = issueBody.id as string;
    const secondDelivery = new MemoryDelivery();
    const resendResponse = await handleResendStaffInvitation(
      ownerRequest(`/api/business/staff/invitations/${firstId}/resend`),
      { params: Promise.resolve({ invitationId: firstId }) },
      secondDelivery,
    );
    expect(resendResponse.status).toBe(200);
    const secondBody = await resendResponse.json();
    expect(secondBody.status).toBe("DELIVERED");
    expect(secondBody.id).not.toBe(firstId);

    const staleTokenResponse = await acceptInvitation(
      acceptanceRequest(email, firstDelivery.messages[0]!.token),
    );
    expect(staleTokenResponse.status).toBe(400);
    const acceptedResponse = await acceptInvitation(
      acceptanceRequest(email, secondDelivery.messages[0]!.token),
    );
    expect(acceptedResponse.status).toBe(200);
    expect(await acceptedResponse.json()).toEqual({ accepted: true });
    expect(acceptedResponse.headers.get("set-cookie")).toContain("kh_session=");
    expect(
      await prisma.tenantMembership.findUniqueOrThrow({
        where: { tenantId_userId: { tenantId, userId: existingUserId } },
        select: { role: true, active: true },
      }),
    ).toEqual({ role: "STAFF", active: true });

    const revokeEmail = `revoke-route-${randomUUID()}@example.test`;
    await createExistingIdentity(revokeEmail);
    const revokeDelivery = new MemoryDelivery();
    const revokeIssue = await handleCreateStaffInvitation(
      ownerRequest("/api/business/staff/invitations", {
        email: revokeEmail,
        role: "MANAGER",
      }),
      revokeDelivery,
    );
    const revokeId = (await revokeIssue.json()).id as string;
    const revoked = await revokeInvitation(
      ownerRequest(`/api/business/staff/invitations/${revokeId}/revoke`),
      { params: Promise.resolve({ invitationId: revokeId }) },
    );
    expect(revoked.status).toBe(200);
    const revokedAcceptance = await acceptInvitation(
      acceptanceRequest(revokeEmail, revokeDelivery.messages[0]!.token),
    );
    expect(revokedAcceptance.status).toBe(400);
    expect(
      await prisma.staffInvitation.findUniqueOrThrow({
        where: { id: revokeId },
        select: { status: true },
      }),
    ).toEqual({ status: "REVOKED" });
  });

  it("makes failed delivery terminal and cannot accept the token", async () => {
    const email = `failed-route-${randomUUID()}@example.test`;
    await createExistingIdentity(email);
    const failingDelivery = new MemoryDelivery();
    failingDelivery.shouldFail = true;
    const response = await handleCreateStaffInvitation(
      ownerRequest("/api/business/staff/invitations", { email, role: "STAFF" }),
      failingDelivery,
    );
    expect(response.status).toBe(503);
    const body = await response.text();
    expect(body).not.toContain(email);
    expect(body).not.toContain(failingDelivery.messages[0]!.token);
    const stored = await prisma.staffInvitation.findFirstOrThrow({
      where: { tenantId, normalizedEmail: email },
      select: { id: true, status: true },
    });
    expect(stored.status).toBe("DELIVERY_FAILED");
    const acceptance = await acceptInvitation(
      acceptanceRequest(email, failingDelivery.messages[0]!.token),
    );
    expect(acceptance.status).toBe(400);
    expect(
      await prisma.tenantMembership.count({
        where: {
          tenantId,
          user: { identities: { some: { identifier: email } } },
        },
      }),
    ).toBe(0);
    expect(
      await prisma.staffInvitationAuditEvent.count({
        where: {
          invitationId: stored.id,
          eventType: "INVITATION_DELIVERY_FAILED",
        },
      }),
    ).toBe(1);
  });
});
