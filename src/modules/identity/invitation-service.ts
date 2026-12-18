import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { getPrismaClient } from "@/shared/database/prisma";
import type { TenantContext } from "@/modules/tenancy/tenant-context";
import { getSessionSecret } from "./auth-secrets";
import type { StaffInvitationDeliveryPort } from "./invitation-delivery";
import { StaffInvitationDeliveryUnavailableError } from "./invitation-delivery";
import {
  STAFF_INVITATION_LIFETIME_MS,
  createStaffInvitationToken,
  digestStaffInvitationToken,
  canAcceptStaffInvitation,
  maskInvitationEmail,
  safeDigestEqual,
} from "./invitation-security";
import {
  createCsrfToken,
  createSessionToken,
  hashSessionToken,
  keyedHash,
  normalizeEmail,
  hashPassword,
  verifyPassword,
} from "./security";
import { SESSION_LIFETIME_MS, type AuthenticatedSession } from "./session";

type InvitationRole = "MANAGER" | "STAFF";
type InvitationState =
  | "PENDING_DELIVERY"
  | "DELIVERED"
  | "REVOKED"
  | "EXPIRED"
  | "DELIVERY_FAILED"
  | "SUPERSEDED"
  | "ACCEPTED";
type InvitationEventType =
  | "INVITATION_CREATED"
  | "INVITATION_DELIVERED"
  | "INVITATION_DELIVERY_FAILED"
  | "INVITATION_RESENT"
  | "INVITATION_REVOKED"
  | "INVITATION_EXPIRED"
  | "INVITATION_ACCEPTED";

export class StaffInvitationPendingError extends Error {
  constructor() {
    super("An active invitation already exists");
    this.name = "StaffInvitationPendingError";
  }
}

export class StaffInvitationNotFoundError extends Error {
  constructor() {
    super("Staff invitation not found");
    this.name = "StaffInvitationNotFoundError";
  }
}

export class StaffInvitationAuthorityChangedError extends Error {
  constructor() {
    super("Staff invitation authority is no longer valid");
    this.name = "StaffInvitationAuthorityChangedError";
  }
}

export class StaffInvitationInvalidError extends Error {
  constructor() {
    super("Invitation is invalid");
    this.name = "StaffInvitationInvalidError";
  }
}

export class StaffInvitationsDisabledError extends Error {
  constructor() {
    super("Staff invitations are unavailable");
    this.name = "StaffInvitationsDisabledError";
  }
}

export class StaffInvitationRateLimitedError extends Error {
  constructor() {
    super("Staff invitation requests are rate limited");
    this.name = "StaffInvitationRateLimitedError";
  }
}

export interface StaffInvitationActor {
  readonly session: AuthenticatedSession;
  readonly tenant: TenantContext;
  readonly correlationId: string;
}

interface LockedInvitation {
  readonly id: string;
  readonly normalized_email: string;
  readonly role: InvitationRole;
  readonly status: InvitationState;
  readonly token_digest: string;
  readonly invited_by_user_id: string;
  readonly issued_at: Date;
  readonly expires_at: Date;
  readonly delivered_at: Date | null;
}

function emailLockKey(tenantId: string, email: string): string {
  return keyedHash(`staff-invitation:${tenantId}:${email}`, getSessionSecret());
}

async function lockInvitationEmail(
  transaction: Prisma.TransactionClient,
  tenantId: string,
  email: string,
): Promise<void> {
  const key = emailLockKey(tenantId, email);
  await transaction.$queryRaw<Array<{ acquired: boolean }>>`
    SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0)) IS NULL AS acquired
  `;
}

async function assertCurrentOwner(
  transaction: Prisma.TransactionClient,
  actor: AuthenticatedSession,
  tenant: TenantContext,
  now: Date,
): Promise<void> {
  const rows = await transaction.$queryRaw<Array<{ user_id: string }>>`
    SELECT membership.user_id
    FROM tenant_memberships AS membership
    JOIN auth_sessions AS session
      ON session.tenant_id = membership.tenant_id
     AND session.user_id = membership.user_id
    WHERE membership.tenant_id = ${tenant.tenantId}::uuid
      AND membership.user_id = ${actor.userId}::uuid
      AND membership.role = 'OWNER'
      AND membership.active = true
      AND session.id = ${actor.id}::uuid
      AND session.revoked_at IS NULL
      AND session.expires_at > ${now}
    FOR UPDATE OF membership, session
  `;
  if (
    actor.tenantId !== tenant.tenantId ||
    actor.role !== "OWNER" ||
    rows.length !== 1
  ) {
    throw new StaffInvitationAuthorityChangedError();
  }
}

async function appendInvitationEvent(
  transaction: Prisma.TransactionClient,
  input: {
    tenantId: string;
    actorUserId: string | null;
    invitationId: string;
    relatedInvitationId?: string;
    targetUserId?: string;
    eventType: InvitationEventType;
    previousStatus: InvitationState | null;
    newStatus: InvitationState;
    correlationId: string;
    occurredAt: Date;
  },
): Promise<void> {
  await transaction.staffInvitationAuditEvent.create({
    data: {
      tenantId: input.tenantId,
      actorType: input.actorUserId ? "USER" : "SYSTEM",
      actorUserId: input.actorUserId,
      invitationId: input.invitationId,
      relatedInvitationId: input.relatedInvitationId,
      targetUserId: input.targetUserId,
      eventType: input.eventType,
      previousStatus: input.previousStatus,
      newStatus: input.newStatus,
      correlationId: input.correlationId,
      occurredAt: input.occurredAt,
    },
  });
}

async function expireLockedInvitation(
  transaction: Prisma.TransactionClient,
  input: {
    tenantId: string;
    invitation: Pick<LockedInvitation, "id" | "status">;
    actorUserId: string | null;
    correlationId: string;
    now: Date;
  },
): Promise<boolean> {
  const updated = await transaction.staffInvitation.updateMany({
    where: {
      id: input.invitation.id,
      tenantId: input.tenantId,
      status: { in: ["PENDING_DELIVERY", "DELIVERED"] },
      expiresAt: { lte: input.now },
    },
    data: { status: "EXPIRED", expiredAt: input.now },
  });
  if (updated.count !== 1) return false;
  await appendInvitationEvent(transaction, {
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    invitationId: input.invitation.id,
    eventType: "INVITATION_EXPIRED",
    previousStatus: input.invitation.status,
    newStatus: "EXPIRED",
    correlationId: input.correlationId,
    occurredAt: input.now,
  });
  return true;
}

async function deliverPendingInvitation(input: {
  tenant: TenantContext;
  invitationId: string;
  token: string;
  delivery: StaffInvitationDeliveryPort;
  correlationId: string;
}): Promise<InvitationState> {
  const prisma = getPrismaClient();
  const invitation = await prisma.staffInvitation.findFirst({
    where: { id: input.invitationId, tenantId: input.tenant.tenantId },
    select: {
      normalizedEmail: true,
      role: true,
      expiresAt: true,
      status: true,
      invitedByUserId: true,
    },
  });
  if (!invitation) throw new StaffInvitationNotFoundError();

  try {
    await input.delivery.deliver({
      invitationId: input.invitationId,
      tenantHostname: input.tenant.hostname,
      recipient: invitation.normalizedEmail,
      role: invitation.role as InvitationRole,
      token: input.token,
      expiresAt: invitation.expiresAt,
    });
  } catch {
    const now = new Date();
    await prisma.$transaction(async (transaction) => {
      const changed = await transaction.staffInvitation.updateMany({
        where: {
          id: input.invitationId,
          tenantId: input.tenant.tenantId,
          status: "PENDING_DELIVERY",
        },
        data: { status: "DELIVERY_FAILED", deliveryFailedAt: now },
      });
      if (changed.count === 1) {
        await appendInvitationEvent(transaction, {
          tenantId: input.tenant.tenantId,
          actorUserId: invitation.invitedByUserId,
          invitationId: input.invitationId,
          eventType: "INVITATION_DELIVERY_FAILED",
          previousStatus: "PENDING_DELIVERY",
          newStatus: "DELIVERY_FAILED",
          correlationId: input.correlationId,
          occurredAt: now,
        });
      }
    });
    throw new StaffInvitationDeliveryUnavailableError();
  }

  const now = new Date();
  return prisma.$transaction(async (transaction) => {
    const changed = await transaction.staffInvitation.updateMany({
      where: {
        id: input.invitationId,
        tenantId: input.tenant.tenantId,
        status: "PENDING_DELIVERY",
        expiresAt: { gt: now },
      },
      data: { status: "DELIVERED", deliveredAt: now },
    });
    if (changed.count === 1) {
      await appendInvitationEvent(transaction, {
        tenantId: input.tenant.tenantId,
        actorUserId: invitation.invitedByUserId,
        invitationId: input.invitationId,
        eventType: "INVITATION_DELIVERED",
        previousStatus: "PENDING_DELIVERY",
        newStatus: "DELIVERED",
        correlationId: input.correlationId,
        occurredAt: now,
      });
    }
    const current = await transaction.staffInvitation.findFirstOrThrow({
      where: { id: input.invitationId, tenantId: input.tenant.tenantId },
      select: { status: true },
    });
    if (current.status === "PENDING_DELIVERY" && invitation.expiresAt <= now) {
      await expireLockedInvitation(transaction, {
        tenantId: input.tenant.tenantId,
        invitation: { id: input.invitationId, status: "PENDING_DELIVERY" },
        actorUserId: invitation.invitedByUserId,
        correlationId: input.correlationId,
        now,
      });
      return "EXPIRED";
    }
    return current.status as InvitationState;
  });
}

async function createPendingInvitation(
  transaction: Prisma.TransactionClient,
  input: {
    tenantId: string;
    normalizedEmail: string;
    role: InvitationRole;
    token: string;
    actorUserId: string;
    now: Date;
    correlationId: string;
  },
): Promise<{ id: string; expiresAt: Date }> {
  const existingIdentity = await transaction.authIdentity.findUnique({
    where: {
      kind_identifier: {
        kind: "EMAIL_PASSWORD",
        identifier: input.normalizedEmail,
      },
    },
    select: {
      user: {
        select: {
          memberships: {
            where: { tenantId: input.tenantId },
            select: { userId: true },
            take: 1,
          },
        },
      },
    },
  });
  if (existingIdentity?.user.memberships.length) {
    throw new StaffInvitationPendingError();
  }

  const id = randomUUID();
  const expiresAt = new Date(
    input.now.getTime() + STAFF_INVITATION_LIFETIME_MS,
  );
  const invitation = await transaction.staffInvitation.create({
    data: {
      id,
      tenantId: input.tenantId,
      normalizedEmail: input.normalizedEmail,
      role: input.role,
      tokenDigest: digestStaffInvitationToken(input.token),
      invitedByUserId: input.actorUserId,
      issuedAt: input.now,
      expiresAt,
      createdAt: input.now,
      updatedAt: input.now,
    },
    select: { id: true, expiresAt: true },
  });
  await appendInvitationEvent(transaction, {
    tenantId: input.tenantId,
    actorUserId: input.actorUserId,
    invitationId: invitation.id,
    eventType: "INVITATION_CREATED",
    previousStatus: null,
    newStatus: "PENDING_DELIVERY",
    correlationId: input.correlationId,
    occurredAt: input.now,
  });
  return invitation;
}

async function materializeExpiredForEmail(
  transaction: Prisma.TransactionClient,
  input: {
    tenantId: string;
    email: string;
    actorUserId: string;
    correlationId: string;
    now: Date;
  },
): Promise<void> {
  const expired = await transaction.$queryRaw<LockedInvitation[]>`
    SELECT id, normalized_email, role::text AS role, status::text AS status,
           token_digest, invited_by_user_id, issued_at, expires_at, delivered_at
    FROM staff_invitations
    WHERE tenant_id = ${input.tenantId}::uuid
      AND normalized_email = ${input.email}
      AND status IN ('PENDING_DELIVERY', 'DELIVERED')
      AND expires_at <= ${input.now}
    FOR UPDATE
  `;
  for (const invitation of expired) {
    await expireLockedInvitation(transaction, {
      tenantId: input.tenantId,
      invitation,
      actorUserId: input.actorUserId,
      correlationId: input.correlationId,
      now: input.now,
    });
  }
}

export async function issueStaffInvitation(
  input: StaffInvitationActor & {
    readonly email: string;
    readonly role: InvitationRole;
    readonly delivery: StaffInvitationDeliveryPort;
  },
): Promise<{
  id: string;
  email: string;
  role: InvitationRole;
  status: InvitationState;
  issuedAt: Date;
  expiresAt: Date;
}> {
  const email = normalizeEmail(input.email);
  const token = createStaffInvitationToken();
  const prisma = getPrismaClient();
  const now = new Date();
  const invitation = await prisma.$transaction(async (transaction) => {
    await lockInvitationEmail(transaction, input.tenant.tenantId, email);
    await assertCurrentOwner(transaction, input.session, input.tenant, now);
    await materializeExpiredForEmail(transaction, {
      tenantId: input.tenant.tenantId,
      email,
      actorUserId: input.session.userId,
      correlationId: input.correlationId,
      now,
    });
    const active = await transaction.staffInvitation.findFirst({
      where: {
        tenantId: input.tenant.tenantId,
        normalizedEmail: email,
        status: { in: ["PENDING_DELIVERY", "DELIVERED"] },
      },
      select: { id: true },
    });
    if (active) throw new StaffInvitationPendingError();
    return createPendingInvitation(transaction, {
      tenantId: input.tenant.tenantId,
      normalizedEmail: email,
      role: input.role,
      token,
      actorUserId: input.session.userId,
      now,
      correlationId: input.correlationId,
    });
  });

  const status = await deliverPendingInvitation({
    tenant: input.tenant,
    invitationId: invitation.id,
    token,
    delivery: input.delivery,
    correlationId: input.correlationId,
  });
  return {
    id: invitation.id,
    email: maskInvitationEmail(email),
    role: input.role,
    status,
    issuedAt: now,
    expiresAt: invitation.expiresAt,
  };
}

export async function resendStaffInvitation(
  input: StaffInvitationActor & {
    readonly invitationId: string;
    readonly delivery: StaffInvitationDeliveryPort;
  },
): Promise<{
  id: string;
  email: string;
  role: InvitationRole;
  status: InvitationState;
  issuedAt: Date;
  expiresAt: Date;
}> {
  const prisma = getPrismaClient();
  const existing = await prisma.staffInvitation.findFirst({
    where: { id: input.invitationId, tenantId: input.tenant.tenantId },
    select: { normalizedEmail: true },
  });
  if (!existing) throw new StaffInvitationNotFoundError();
  const email = existing.normalizedEmail;
  const token = createStaffInvitationToken();
  const now = new Date();
  const result = await prisma.$transaction(async (transaction) => {
    await lockInvitationEmail(transaction, input.tenant.tenantId, email);
    await assertCurrentOwner(transaction, input.session, input.tenant, now);
    const rows = await transaction.$queryRaw<LockedInvitation[]>`
      SELECT id, normalized_email, role::text AS role, status::text AS status,
             token_digest, invited_by_user_id, issued_at, expires_at, delivered_at
      FROM staff_invitations
      WHERE id = ${input.invitationId}::uuid
        AND tenant_id = ${input.tenant.tenantId}::uuid
      FOR UPDATE
    `;
    const old = rows[0];
    if (!old) throw new StaffInvitationNotFoundError();
    if (
      (old.status === "PENDING_DELIVERY" || old.status === "DELIVERED") &&
      old.expires_at <= now
    ) {
      await expireLockedInvitation(transaction, {
        tenantId: input.tenant.tenantId,
        invitation: old,
        actorUserId: input.session.userId,
        correlationId: input.correlationId,
        now,
      });
      return { kind: "expired" as const };
    }
    if (old.status !== "PENDING_DELIVERY" && old.status !== "DELIVERED") {
      throw new StaffInvitationNotFoundError();
    }

    const changed = await transaction.staffInvitation.updateMany({
      where: {
        id: old.id,
        tenantId: input.tenant.tenantId,
        status: old.status,
      },
      data: { status: "SUPERSEDED", supersededAt: now },
    });
    if (changed.count !== 1) throw new StaffInvitationNotFoundError();
    const replacement = await createPendingInvitation(transaction, {
      tenantId: input.tenant.tenantId,
      normalizedEmail: email,
      role: old.role,
      token,
      actorUserId: input.session.userId,
      now,
      correlationId: input.correlationId,
    });
    await appendInvitationEvent(transaction, {
      tenantId: input.tenant.tenantId,
      actorUserId: input.session.userId,
      invitationId: old.id,
      relatedInvitationId: replacement.id,
      eventType: "INVITATION_RESENT",
      previousStatus: old.status,
      newStatus: "SUPERSEDED",
      correlationId: input.correlationId,
      occurredAt: now,
    });
    return { kind: "created" as const, replacement };
  });
  if (result.kind === "expired") throw new StaffInvitationNotFoundError();
  const status = await deliverPendingInvitation({
    tenant: input.tenant,
    invitationId: result.replacement.id,
    token,
    delivery: input.delivery,
    correlationId: input.correlationId,
  });
  return {
    id: result.replacement.id,
    email: maskInvitationEmail(email),
    role: (
      await prisma.staffInvitation.findFirstOrThrow({
        where: { id: result.replacement.id, tenantId: input.tenant.tenantId },
        select: { role: true },
      })
    ).role as InvitationRole,
    status,
    issuedAt: now,
    expiresAt: result.replacement.expiresAt,
  };
}

export async function revokeStaffInvitation(
  input: StaffInvitationActor & {
    readonly invitationId: string;
  },
): Promise<{ revoked: true }> {
  const prisma = getPrismaClient();
  const now = new Date();
  const result = await prisma.$transaction(async (transaction) => {
    await assertCurrentOwner(transaction, input.session, input.tenant, now);
    const rows = await transaction.$queryRaw<LockedInvitation[]>`
      SELECT id, normalized_email, role::text AS role, status::text AS status,
             token_digest, invited_by_user_id, issued_at, expires_at, delivered_at
      FROM staff_invitations
      WHERE id = ${input.invitationId}::uuid
        AND tenant_id = ${input.tenant.tenantId}::uuid
      FOR UPDATE
    `;
    const invitation = rows[0];
    if (!invitation) throw new StaffInvitationNotFoundError();
    if (invitation.status === "REVOKED") return "revoked" as const;
    if (
      (invitation.status === "PENDING_DELIVERY" ||
        invitation.status === "DELIVERED") &&
      invitation.expires_at <= now
    ) {
      await expireLockedInvitation(transaction, {
        tenantId: input.tenant.tenantId,
        invitation,
        actorUserId: input.session.userId,
        correlationId: input.correlationId,
        now,
      });
      return "expired" as const;
    }
    if (
      invitation.status !== "PENDING_DELIVERY" &&
      invitation.status !== "DELIVERED"
    ) {
      throw new StaffInvitationNotFoundError();
    }

    const updated = await transaction.staffInvitation.updateMany({
      where: {
        id: invitation.id,
        tenantId: input.tenant.tenantId,
        status: invitation.status,
      },
      data: { status: "REVOKED", revokedAt: now },
    });
    if (updated.count !== 1) throw new StaffInvitationNotFoundError();
    await appendInvitationEvent(transaction, {
      tenantId: input.tenant.tenantId,
      actorUserId: input.session.userId,
      invitationId: invitation.id,
      eventType: "INVITATION_REVOKED",
      previousStatus: invitation.status,
      newStatus: "REVOKED",
      correlationId: input.correlationId,
      occurredAt: now,
    });
    return "revoked" as const;
  });
  if (result === "expired") throw new StaffInvitationNotFoundError();
  return { revoked: true };
}

export async function listStaffInvitations(
  input: StaffInvitationActor & {
    readonly after?: string;
    readonly limit: number;
  },
): Promise<{
  items: Array<{
    id: string;
    email: string;
    role: InvitationRole;
    status: InvitationState;
    issuedAt: Date;
    expiresAt: Date;
    deliveredAt: Date | null;
    revokedAt: Date | null;
    acceptedAt: Date | null;
  }>;
  nextCursor: string | null;
}> {
  const prisma = getPrismaClient();
  const now = new Date();
  return prisma.$transaction(async (transaction) => {
    await assertCurrentOwner(transaction, input.session, input.tenant, now);
    const page = await transaction.staffInvitation.findMany({
      where: { tenantId: input.tenant.tenantId },
      orderBy: [{ issuedAt: "desc" }, { id: "desc" }],
      ...(input.after ? { cursor: { id: input.after }, skip: 1 } : {}),
      take: input.limit + 1,
      select: {
        id: true,
        normalizedEmail: true,
        role: true,
        status: true,
        issuedAt: true,
        expiresAt: true,
        deliveredAt: true,
        revokedAt: true,
        acceptedAt: true,
      },
    });
    for (const item of page.slice(0, input.limit)) {
      if (
        (item.status === "PENDING_DELIVERY" || item.status === "DELIVERED") &&
        item.expiresAt <= now
      ) {
        const invitation: Pick<LockedInvitation, "id" | "status"> = {
          id: item.id,
          status: item.status,
        };
        await expireLockedInvitation(transaction, {
          tenantId: input.tenant.tenantId,
          invitation,
          actorUserId: input.session.userId,
          correlationId: input.correlationId,
          now,
        });
      }
    }
    const hasMore = page.length > input.limit;
    const selected = page.slice(0, input.limit);
    const refreshed = await transaction.staffInvitation.findMany({
      where: {
        id: { in: selected.map((item) => item.id) },
        tenantId: input.tenant.tenantId,
      },
      select: {
        id: true,
        normalizedEmail: true,
        role: true,
        status: true,
        issuedAt: true,
        expiresAt: true,
        deliveredAt: true,
        revokedAt: true,
        acceptedAt: true,
      },
    });
    const order = new Map(selected.map((item, index) => [item.id, index]));
    refreshed.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    return {
      items: refreshed.map((item) => ({
        id: item.id,
        email: maskInvitationEmail(item.normalizedEmail),
        role: item.role as InvitationRole,
        status: item.status as InvitationState,
        issuedAt: item.issuedAt,
        expiresAt: item.expiresAt,
        deliveredAt: item.deliveredAt,
        revokedAt: item.revokedAt,
        acceptedAt: item.acceptedAt,
      })),
      nextCursor: hasMore ? (selected.at(-1)?.id ?? null) : null,
    };
  });
}

let dummyPasswordHash: Promise<string> | undefined;
async function getDummyPasswordHash(): Promise<string> {
  if (!dummyPasswordHash) {
    dummyPasswordHash = hashPassword(createSessionToken());
  }
  return dummyPasswordHash;
}

export async function acceptStaffInvitation(input: {
  readonly tenant: TenantContext;
  readonly email: string;
  readonly password: string;
  readonly token: string;
  readonly correlationId: string;
}): Promise<
  | {
      kind: "accepted";
      userId: string;
      credentials: { token: string; csrfToken: string; expiresAt: Date };
    }
  | { kind: "invalid" }
> {
  const email = normalizeEmail(input.email);
  const prisma = getPrismaClient();
  const identity = await prisma.authIdentity.findUnique({
    where: { kind_identifier: { kind: "EMAIL_PASSWORD", identifier: email } },
    select: { id: true, userId: true, passwordHash: true },
  });
  const passwordMatches = await verifyPassword(
    identity?.passwordHash ?? (await getDummyPasswordHash()),
    input.password,
  );
  if (!identity || !identity.passwordHash || !passwordMatches) {
    return { kind: "invalid" };
  }

  const digest = digestStaffInvitationToken(input.token);
  const initial = await prisma.staffInvitation.findFirst({
    where: { tenantId: input.tenant.tenantId, tokenDigest: digest },
    select: { normalizedEmail: true },
  });
  if (!initial || initial.normalizedEmail !== email) return { kind: "invalid" };

  const now = new Date();
  const emailKey = emailLockKey(input.tenant.tenantId, email);
  const result = await prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw<Array<{ acquired: boolean }>>`
      SELECT pg_advisory_xact_lock(hashtextextended(${emailKey}, 0)) IS NULL AS acquired
    `;
    const rows = await transaction.$queryRaw<LockedInvitation[]>`
      SELECT id, normalized_email, role::text AS role, status::text AS status,
             token_digest, invited_by_user_id, issued_at, expires_at, delivered_at
      FROM staff_invitations
      WHERE tenant_id = ${input.tenant.tenantId}::uuid
        AND token_digest = ${digest}
      FOR UPDATE
    `;
    const invitation = rows[0];
    if (
      !invitation ||
      invitation.normalized_email !== email ||
      !safeDigestEqual(invitation.token_digest, digest)
    ) {
      return { kind: "invalid" as const };
    }
    if (
      (invitation.status === "PENDING_DELIVERY" ||
        invitation.status === "DELIVERED") &&
      invitation.expires_at <= now
    ) {
      await expireLockedInvitation(transaction, {
        tenantId: input.tenant.tenantId,
        invitation,
        actorUserId: null,
        correlationId: input.correlationId,
        now,
      });
      return { kind: "invalid" as const };
    }
    if (
      !canAcceptStaffInvitation(invitation.status, invitation.expires_at, now)
    ) {
      return { kind: "invalid" as const };
    }

    const currentIdentity = await transaction.authIdentity.findUnique({
      where: { id: identity.id },
      select: { userId: true, passwordHash: true, identifier: true },
    });
    if (
      !currentIdentity ||
      currentIdentity.userId !== identity.userId ||
      currentIdentity.passwordHash !== identity.passwordHash ||
      currentIdentity.identifier !== email
    ) {
      return { kind: "invalid" as const };
    }
    const existingMembership = await transaction.tenantMembership.findUnique({
      where: {
        tenantId_userId: {
          tenantId: input.tenant.tenantId,
          userId: identity.userId,
        },
      },
      select: { userId: true },
    });
    if (existingMembership) return { kind: "invalid" as const };

    await transaction.tenantMembership.create({
      data: {
        tenantId: input.tenant.tenantId,
        userId: identity.userId,
        role: invitation.role,
        active: true,
      },
    });
    await transaction.staffInvitation.update({
      where: { id: invitation.id },
      data: {
        status: "ACCEPTED",
        acceptedAt: now,
        acceptedUserId: identity.userId,
      },
    });

    const token = createSessionToken();
    const csrfToken = createCsrfToken();
    const expiresAt = new Date(now.getTime() + SESSION_LIFETIME_MS);
    await transaction.authSession.create({
      data: {
        tenantId: input.tenant.tenantId,
        userId: identity.userId,
        tokenHash: hashSessionToken(token),
        csrfTokenHash: keyedHash(`csrf:${csrfToken}`, getSessionSecret()),
        expiresAt,
      },
    });
    await appendInvitationEvent(transaction, {
      tenantId: input.tenant.tenantId,
      actorUserId: identity.userId,
      invitationId: invitation.id,
      targetUserId: identity.userId,
      eventType: "INVITATION_ACCEPTED",
      previousStatus: "DELIVERED",
      newStatus: "ACCEPTED",
      correlationId: input.correlationId,
      occurredAt: now,
    });
    await transaction.membershipAuditEvent.create({
      data: {
        tenantId: input.tenant.tenantId,
        actorUserId: identity.userId,
        targetUserId: identity.userId,
        eventType: "MEMBERSHIP_ACTIVATED",
        previousRole: invitation.role,
        newRole: invitation.role,
        previousActive: false,
        newActive: true,
        correlationId: input.correlationId,
        occurredAt: now,
      },
    });
    return {
      kind: "accepted" as const,
      userId: identity.userId,
      credentials: { token, csrfToken, expiresAt },
    };
  });
  return result;
}
