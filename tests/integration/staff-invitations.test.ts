import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "../../src/generated/prisma/client";
import type { AuthenticatedSession } from "../../src/modules/identity/session";
import type {
  StaffInvitationDeliveryPort,
  StaffInvitationDelivery,
} from "../../src/modules/identity/invitation-delivery";
import { StaffInvitationDeliveryUnavailableError } from "../../src/modules/identity/invitation-delivery";
import {
  StaffInvitationAuthorityChangedError,
  StaffInvitationPendingError,
  acceptStaffInvitation,
  issueStaffInvitation,
  listStaffInvitations,
  resendStaffInvitation,
  revokeStaffInvitation,
} from "../../src/modules/identity/invitation-service";
import {
  createSessionToken,
  hashPassword,
  hashSessionToken,
  keyedHash,
} from "../../src/modules/identity/security";
import { parseTestDatabaseUrl } from "../../src/shared/database/test-database-target";

class MemoryInvitationDelivery implements StaffInvitationDeliveryPort {
  readonly messages: StaffInvitationDelivery[] = [];
  fail = false;

  async deliver(message: StaffInvitationDelivery): Promise<void> {
    if (this.fail) throw new Error("private provider detail");
    this.messages.push(message);
  }
}

const tenantHostname = "kaffa.localhost";
const tenantContext = { tenantId: "", hostname: tenantHostname };
const password = "existing-identity-password-94!";
let prisma: PrismaClient;
let tenantId: string;
let owner: AuthenticatedSession;
let manager: AuthenticatedSession;

async function createActor(
  role: "OWNER" | "MANAGER",
): Promise<AuthenticatedSession> {
  const user = await prisma.user.create({ data: {} });
  await prisma.tenantMembership.create({
    data: { tenantId, userId: user.id, role, active: true },
  });
  const token = createSessionToken();
  const csrf = createSessionToken();
  const session = await prisma.authSession.create({
    data: {
      tenantId,
      userId: user.id,
      tokenHash: hashSessionToken(token),
      csrfTokenHash: keyedHash(`csrf:${csrf}`, process.env.SESSION_SECRET!),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
    select: { id: true, expiresAt: true, csrfTokenHash: true },
  });
  return {
    id: session.id,
    userId: user.id,
    tenantId,
    role,
    csrfTokenHash: session.csrfTokenHash,
    expiresAt: session.expiresAt,
  };
}

async function createExistingIdentity(email: string) {
  const otherTenant = await prisma.tenant.create({
    data: {
      name: "Invitation Identity Fixture",
      slug: `invite-identity-${randomUUID()}`,
      isDemo: false,
    },
  });
  const user = await prisma.user.create({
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
  return { userId: user.id, otherTenantId: otherTenant.id };
}

function ownerInput(email: string, delivery = new MemoryInvitationDelivery()) {
  return {
    session: owner,
    tenant: { ...tenantContext, tenantId },
    email,
    role: "STAFF" as const,
    correlationId: randomUUID(),
    delivery,
  };
}

describe("staff invitation lifecycle in PostgreSQL", () => {
  beforeAll(async () => {
    process.env.SESSION_SECRET ??=
      "task-016-invitation-test-session-secret-32-bytes";
    const databaseUrl = parseTestDatabaseUrl(process.env.DATABASE_URL);
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: databaseUrl.toString() }),
    });
    const tenant = await prisma.tenant.findUniqueOrThrow({
      where: { slug: "kaffa-house" },
      select: { id: true },
    });
    tenantId = tenant.id;
    owner = await createActor("OWNER");
    manager = await createActor("MANAGER");
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it("issues a seven-day delivered invitation with only a digest at rest", async () => {
    const email = `invite-${randomUUID()}@example.test`;
    const delivery = new MemoryInvitationDelivery();
    const result = await issueStaffInvitation(ownerInput(email, delivery));
    const message = delivery.messages[0]!;
    const stored = await prisma.staffInvitation.findUniqueOrThrow({
      where: { id: result.id },
    });
    expect(result).toMatchObject({
      email: `${email[0]}***@example.test`,
      role: "STAFF",
      status: "DELIVERED",
    });
    expect(stored.expiresAt.getTime() - stored.issuedAt.getTime()).toBe(
      7 * 24 * 60 * 60 * 1000,
    );
    expect(stored.tokenDigest).not.toBe(message.token);
    expect(stored.tokenDigest).toHaveLength(64);
    expect(JSON.stringify(stored)).not.toContain(message.token);
    expect(JSON.stringify(result)).not.toContain(message.token);
    expect(
      await prisma.staffInvitationAuditEvent.findMany({
        where: { invitationId: result.id },
        select: { eventType: true },
        orderBy: { occurredAt: "asc" },
      }),
    ).toEqual([
      { eventType: "INVITATION_CREATED" },
      { eventType: "INVITATION_DELIVERED" },
    ]);
  });

  it("denies Manager service access and serializes duplicate creates", async () => {
    const email = `duplicate-${randomUUID()}@example.test`;
    const managerAttempt = issueStaffInvitation({
      ...ownerInput(email),
      session: manager,
    });
    await expect(managerAttempt).rejects.toBeInstanceOf(
      StaffInvitationAuthorityChangedError,
    );

    const deliveryA = new MemoryInvitationDelivery();
    const deliveryB = new MemoryInvitationDelivery();
    const results = await Promise.allSettled([
      issueStaffInvitation(ownerInput(email, deliveryA)),
      issueStaffInvitation(ownerInput(email, deliveryB)),
    ]);
    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.status === "rejected"),
    ).toHaveLength(1);
    const rejected = results.find((result) => result.status === "rejected");
    expect(rejected).toMatchObject({
      reason: expect.any(StaffInvitationPendingError),
    });
    expect(deliveryA.messages.length + deliveryB.messages.length).toBe(1);
    expect(
      await prisma.staffInvitation.count({
        where: {
          tenantId,
          normalizedEmail: email,
          status: { in: ["PENDING_DELIVERY", "DELIVERED"] },
        },
      }),
    ).toBe(1);
  });

  it("enforces the active tenant/email invariant in the database", async () => {
    const email = `unique-${randomUUID()}@example.test`;
    const delivery = new MemoryInvitationDelivery();
    const issued = await issueStaffInvitation(ownerInput(email, delivery));
    const row = await prisma.staffInvitation.findUniqueOrThrow({
      where: { id: issued.id },
    });
    await expect(
      prisma.staffInvitation.create({
        data: {
          tenantId,
          normalizedEmail: email,
          role: "MANAGER",
          tokenDigest: "a".repeat(64),
          status: "PENDING_DELIVERY",
          invitedByUserId: owner.userId,
          issuedAt: new Date(),
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      }),
    ).rejects.toThrow();
    expect(row.status).toBe("DELIVERED");
  });

  it("resend supersedes the old token and reuses an existing global identity on acceptance", async () => {
    const email = `reuse-${randomUUID()}@example.test`;
    const identity = await createExistingIdentity(email);
    const firstDelivery = new MemoryInvitationDelivery();
    const first = await issueStaffInvitation(ownerInput(email, firstDelivery));
    const secondDelivery = new MemoryInvitationDelivery();
    const second = await resendStaffInvitation({
      session: owner,
      tenant: { ...tenantContext, tenantId },
      invitationId: first.id,
      correlationId: randomUUID(),
      delivery: secondDelivery,
    });
    expect(second.id).not.toBe(first.id);
    expect(
      await prisma.staffInvitation.findUniqueOrThrow({
        where: { id: first.id },
        select: { status: true },
      }),
    ).toEqual({ status: "SUPERSEDED" });
    await expect(
      acceptStaffInvitation({
        tenant: { ...tenantContext, tenantId },
        email,
        password,
        token: firstDelivery.messages[0]!.token,
        correlationId: randomUUID(),
      }),
    ).resolves.toEqual({ kind: "invalid" });

    const accepted = await acceptStaffInvitation({
      tenant: { ...tenantContext, tenantId },
      email,
      password,
      token: secondDelivery.messages[0]!.token,
      correlationId: randomUUID(),
    });
    expect(accepted.kind).toBe("accepted");
    expect(await prisma.user.count({ where: { id: identity.userId } })).toBe(1);
    expect(
      await prisma.authIdentity.count({
        where: { kind: "EMAIL_PASSWORD", identifier: email },
      }),
    ).toBe(1);
    expect(
      await prisma.tenantMembership.findUniqueOrThrow({
        where: { tenantId_userId: { tenantId, userId: identity.userId } },
        select: { role: true, active: true },
      }),
    ).toEqual({ role: "STAFF", active: true });
    expect(
      await prisma.tenantMembership.findUniqueOrThrow({
        where: {
          tenantId_userId: {
            tenantId: identity.otherTenantId,
            userId: identity.userId,
          },
        },
        select: { role: true, active: true },
      }),
    ).toEqual({ role: "STAFF", active: true });
  });

  it("serializes concurrent acceptance so exactly one membership and audit pair is created", async () => {
    const email = `concurrent-${randomUUID()}@example.test`;
    const identity = await createExistingIdentity(email);
    const delivery = new MemoryInvitationDelivery();
    const invitation = await issueStaffInvitation(ownerInput(email, delivery));
    const accept = () =>
      acceptStaffInvitation({
        tenant: { ...tenantContext, tenantId },
        email,
        password,
        token: delivery.messages[0]!.token,
        correlationId: randomUUID(),
      });
    const results = await Promise.all([accept(), accept()]);
    expect(results.filter((result) => result.kind === "accepted")).toHaveLength(
      1,
    );
    expect(results.filter((result) => result.kind === "invalid")).toHaveLength(
      1,
    );
    expect(
      await prisma.tenantMembership.count({
        where: { tenantId, userId: identity.userId },
      }),
    ).toBe(1);
    expect(
      await prisma.staffInvitationAuditEvent.count({
        where: {
          invitationId: invitation.id,
          eventType: "INVITATION_ACCEPTED",
        },
      }),
    ).toBe(1);
    expect(
      await prisma.membershipAuditEvent.count({
        where: {
          tenantId,
          targetUserId: identity.userId,
          eventType: "MEMBERSHIP_ACTIVATED",
        },
      }),
    ).toBe(1);
  });

  it("rejects cross-tenant, wrong-email, wrong-password and expired acceptance generically", async () => {
    const email = `invalid-${randomUUID()}@example.test`;
    const identity = await createExistingIdentity(email);
    const delivery = new MemoryInvitationDelivery();
    const invitation = await issueStaffInvitation(ownerInput(email, delivery));
    const token = delivery.messages[0]!.token;
    const wrongTenant = await acceptStaffInvitation({
      tenant: { tenantId: identity.otherTenantId, hostname: "other.localhost" },
      email,
      password,
      token,
      correlationId: randomUUID(),
    });
    const wrongEmail = await acceptStaffInvitation({
      tenant: { ...tenantContext, tenantId },
      email: `not-${email}`,
      password,
      token,
      correlationId: randomUUID(),
    });
    const wrongPassword = await acceptStaffInvitation({
      tenant: { ...tenantContext, tenantId },
      email,
      password: "incorrect password",
      token,
      correlationId: randomUUID(),
    });
    expect([wrongTenant.kind, wrongEmail.kind, wrongPassword.kind]).toEqual([
      "invalid",
      "invalid",
      "invalid",
    ]);

    await prisma.staffInvitation.update({
      where: { id: invitation.id },
      data: { expiresAt: new Date(Date.now() - 1) },
    });
    const expired = await acceptStaffInvitation({
      tenant: { ...tenantContext, tenantId },
      email,
      password,
      token,
      correlationId: randomUUID(),
    });
    expect(expired).toEqual({ kind: "invalid" });
    expect(
      await prisma.staffInvitation.findUniqueOrThrow({
        where: { id: invitation.id },
        select: { status: true },
      }),
    ).toEqual({ status: "EXPIRED" });
    expect(
      await prisma.staffInvitationAuditEvent.count({
        where: {
          invitationId: invitation.id,
          eventType: "INVITATION_EXPIRED",
          actorType: "SYSTEM",
        },
      }),
    ).toBe(1);
  });

  it("treats delivery failure as terminal, revoke as idempotent, and accepted invites as immutable", async () => {
    const failedEmail = `failed-${randomUUID()}@example.test`;
    const failedDelivery = new MemoryInvitationDelivery();
    failedDelivery.fail = true;
    await expect(
      issueStaffInvitation(ownerInput(failedEmail, failedDelivery)),
    ).rejects.toBeInstanceOf(StaffInvitationDeliveryUnavailableError);
    const failed = await prisma.staffInvitation.findFirstOrThrow({
      where: { tenantId, normalizedEmail: failedEmail },
      select: { id: true, status: true },
    });
    expect(failed.status).toBe("DELIVERY_FAILED");

    const revokeEmail = `revoke-${randomUUID()}@example.test`;
    const revokeDelivery = new MemoryInvitationDelivery();
    const revoked = await issueStaffInvitation(
      ownerInput(revokeEmail, revokeDelivery),
    );
    await expect(
      revokeStaffInvitation({
        session: owner,
        tenant: { ...tenantContext, tenantId },
        invitationId: revoked.id,
        correlationId: randomUUID(),
      }),
    ).resolves.toEqual({ revoked: true });
    await expect(
      revokeStaffInvitation({
        session: owner,
        tenant: { ...tenantContext, tenantId },
        invitationId: revoked.id,
        correlationId: randomUUID(),
      }),
    ).resolves.toEqual({ revoked: true });
    await expect(
      acceptStaffInvitation({
        tenant: { ...tenantContext, tenantId },
        email: revokeEmail,
        password,
        token: revokeDelivery.messages[0]!.token,
        correlationId: randomUUID(),
      }),
    ).resolves.toEqual({ kind: "invalid" });
    expect(
      await prisma.staffInvitationAuditEvent.count({
        where: { invitationId: revoked.id, eventType: "INVITATION_REVOKED" },
      }),
    ).toBe(1);
  });

  it("masks owner list data and rejects update/delete/truncate of invitation audit", async () => {
    const email = `audit-${randomUUID()}@example.test`;
    const delivery = new MemoryInvitationDelivery();
    const invitation = await issueStaffInvitation(ownerInput(email, delivery));
    const listed = await listStaffInvitations({
      session: owner,
      tenant: { ...tenantContext, tenantId },
      limit: 25,
      correlationId: randomUUID(),
    });
    const item = listed.items.find(
      (candidate) => candidate.id === invitation.id,
    );
    expect(item?.email).toBe(`${email[0]}***@example.test`);
    expect(JSON.stringify(item)).not.toContain(email);

    const event = await prisma.staffInvitationAuditEvent.findFirstOrThrow({
      where: { invitationId: invitation.id },
      select: { id: true },
    });
    await expect(
      prisma.staffInvitationAuditEvent.update({
        where: { id: event.id },
        data: { newStatus: "REVOKED" },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.staffInvitationAuditEvent.delete({ where: { id: event.id } }),
    ).rejects.toThrow();
    await expect(
      prisma.$executeRaw`TRUNCATE TABLE staff_invitation_audit_events`,
    ).rejects.toThrow();
    expect(
      await prisma.staffInvitationAuditEvent.count({
        where: { invitationId: invitation.id },
      }),
    ).toBe(2);
  });
});
