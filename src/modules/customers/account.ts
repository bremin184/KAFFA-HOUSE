import "server-only";
import { getPrismaClient } from "@/shared/database/prisma";
import type { AuthenticatedSession } from "@/modules/identity/session";
import type { TenantContext } from "@/modules/tenancy/tenant-context";
import {
  hasPermission,
  type PermissionId,
} from "@/modules/identity/permissions";
import {
  CustomerAccessDeniedError,
  currentMarketingPreferences,
  recordMarketingPreferences,
  type MarketingChannel,
} from "./consent-store";
export {
  CustomerAccessDeniedError,
  MARKETING_CHANNELS,
  MARKETING_DISCLOSURE_STATUS,
  MARKETING_POLICY_VERSION,
  type MarketingChannel,
} from "./consent-store";

function assertCustomer(
  session: AuthenticatedSession,
  tenant: TenantContext,
  permission: PermissionId,
) {
  if (
    session.tenantId !== tenant.tenantId ||
    !hasPermission(session.role, permission)
  ) {
    throw new CustomerAccessDeniedError();
  }
}

export async function getCustomerAccount(
  session: AuthenticatedSession,
  tenant: TenantContext,
) {
  assertCustomer(session, tenant, "customer.account.read_self");
  const prisma = getPrismaClient();
  const [membership, profile, events] = await Promise.all([
    prisma.tenantMembership.findFirst({
      where: {
        tenantId: tenant.tenantId,
        userId: session.userId,
        active: true,
        role: "CUSTOMER",
      },
      select: { active: true, createdAt: true },
    }),
    prisma.customerProfile.findUnique({
      where: {
        tenantId_userId: { tenantId: tenant.tenantId, userId: session.userId },
      },
      select: { displayName: true },
    }),
    prisma.customerConsentEvent.findMany({
      where: {
        tenantId: tenant.tenantId,
        userId: session.userId,
        purpose: "MARKETING_COMMUNICATIONS",
      },
      orderBy: { sequence: "desc" },
      select: {
        purpose: true,
        channel: true,
        granted: true,
        policyVersion: true,
        recordedAt: true,
        sequence: true,
      },
    }),
  ]);
  if (!membership) throw new CustomerAccessDeniedError();
  return {
    membership: {
      status: "ACTIVE" as const,
      joinedAt: membership.createdAt.toISOString(),
    },
    profile: { displayName: profile?.displayName ?? null },
    settings: currentMarketingPreferences(events),
    consentHistory: events.map((event) => ({
      purpose: event.purpose,
      channel: event.channel,
      granted: event.granted,
      policyVersion: event.policyVersion,
      recordedAt: event.recordedAt.toISOString(),
    })),
  };
}

export async function updateCustomerProfile(
  session: AuthenticatedSession,
  tenant: TenantContext,
  displayName: string | null,
) {
  assertCustomer(session, tenant, "customer.profile.update_self");
  const prisma = getPrismaClient();
  const membership = await prisma.tenantMembership.findFirst({
    where: {
      tenantId: tenant.tenantId,
      userId: session.userId,
      role: "CUSTOMER",
      active: true,
    },
    select: { userId: true },
  });
  if (!membership) throw new CustomerAccessDeniedError();
  const profile = await prisma.customerProfile.upsert({
    where: {
      tenantId_userId: { tenantId: tenant.tenantId, userId: session.userId },
    },
    create: { tenantId: tenant.tenantId, userId: session.userId, displayName },
    update: { displayName },
    select: { displayName: true },
  });
  return { displayName: profile.displayName };
}

export async function updateMarketingPreferences(
  session: AuthenticatedSession,
  tenant: TenantContext,
  preferences: Partial<Record<MarketingChannel, boolean>>,
) {
  assertCustomer(session, tenant, "customer.consent.update_self");
  const prisma = getPrismaClient();
  return prisma.$transaction((transaction) =>
    recordMarketingPreferences(
      transaction,
      tenant.tenantId,
      session.userId,
      preferences,
    ),
  );
}
