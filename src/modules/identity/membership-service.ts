import "server-only";
import { getPrismaClient } from "@/shared/database/prisma";
import type { TenantContext } from "@/modules/tenancy/tenant-context";
import type { AuthenticatedSession } from "./session";

export class MembershipNotFoundError extends Error {
  constructor() {
    super("Membership not found");
    this.name = "MembershipNotFoundError";
  }
}

export class MembershipAuthorityChangedError extends Error {
  constructor() {
    super("Membership authority is no longer valid");
    this.name = "MembershipAuthorityChangedError";
  }
}

export type MembershipChange =
  { readonly active: boolean } | { readonly role: "MANAGER" | "STAFF" };

interface LockedMembership {
  readonly role: string;
  readonly active: boolean;
}

export async function changeStaffMembership(input: {
  readonly actor: AuthenticatedSession;
  readonly targetUserId: string;
  readonly tenant: TenantContext;
  readonly change: MembershipChange;
  readonly correlationId: string;
}) {
  const prisma = getPrismaClient();
  const now = new Date();

  return prisma.$transaction(async (transaction) => {
    const actorRows = await transaction.$queryRaw<LockedMembership[]>`
      SELECT membership.role::text AS role, membership.active
      FROM tenant_memberships AS membership
      JOIN auth_sessions AS session
        ON session.tenant_id = membership.tenant_id
       AND session.user_id = membership.user_id
      WHERE membership.tenant_id = ${input.tenant.tenantId}::uuid
        AND membership.user_id = ${input.actor.userId}::uuid
        AND membership.active = true
        AND membership.role = 'OWNER'
        AND session.id = ${input.actor.id}::uuid
        AND session.revoked_at IS NULL
        AND session.expires_at > ${now}
      FOR UPDATE OF membership, session
    `;
    if (actorRows.length !== 1) throw new MembershipAuthorityChangedError();

    const targetRows = await transaction.$queryRaw<LockedMembership[]>`
      SELECT role::text AS role, active
      FROM tenant_memberships
      WHERE tenant_id = ${input.tenant.tenantId}::uuid
        AND user_id = ${input.targetUserId}::uuid
      FOR UPDATE
    `;
    const target = targetRows[0];
    // Owner lifecycle and customer membership changes remain outside this slice.
    if (!target || (target.role !== "MANAGER" && target.role !== "STAFF")) {
      throw new MembershipNotFoundError();
    }

    const nextRole = "role" in input.change ? input.change.role : target.role;
    const nextActive =
      "active" in input.change ? input.change.active : target.active;
    if (nextRole === target.role && nextActive === target.active) {
      return { role: target.role, active: target.active };
    }

    let eventType:
      | "MEMBERSHIP_ACTIVATED"
      | "MEMBERSHIP_DEACTIVATED"
      | "MEMBERSHIP_ROLE_CHANGED";
    if (nextActive !== target.active) {
      eventType = nextActive
        ? "MEMBERSHIP_ACTIVATED"
        : "MEMBERSHIP_DEACTIVATED";
    } else {
      eventType = "MEMBERSHIP_ROLE_CHANGED";
    }

    await transaction.tenantMembership.update({
      where: {
        tenantId_userId: {
          tenantId: input.tenant.tenantId,
          userId: input.targetUserId,
        },
      },
      data: { role: nextRole as "MANAGER" | "STAFF", active: nextActive },
    });

    // Revoking on activation too guarantees an old inactive session cannot revive.
    await transaction.authSession.updateMany({
      where: {
        tenantId: input.tenant.tenantId,
        userId: input.targetUserId,
        revokedAt: null,
      },
      data: { revokedAt: now },
    });

    await transaction.membershipAuditEvent.create({
      data: {
        tenantId: input.tenant.tenantId,
        actorUserId: input.actor.userId,
        targetUserId: input.targetUserId,
        eventType,
        previousRole: target.role as "MANAGER" | "STAFF",
        newRole: nextRole as "MANAGER" | "STAFF",
        previousActive: target.active,
        newActive: nextActive,
        correlationId: input.correlationId,
        occurredAt: now,
      },
    });

    return { role: nextRole, active: nextActive };
  });
}
