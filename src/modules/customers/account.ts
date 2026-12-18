import "server-only";
import { getPrismaClient } from "@/shared/database/prisma";
import type { AuthenticatedSession } from "@/modules/identity/session";
import type { TenantContext } from "@/modules/tenancy/tenant-context";

export const MARKETING_POLICY_VERSION = "marketing-v1";
export const MARKETING_CHANNELS = ["EMAIL", "SMS", "WHATSAPP"] as const;
export type MarketingChannel = (typeof MARKETING_CHANNELS)[number];

export class CustomerAccessDeniedError extends Error {}

function assertCustomer(session: AuthenticatedSession, tenant: TenantContext) {
  if (
    session.tenantId !== tenant.tenantId ||
    session.membershipType !== "CUSTOMER"
  ) {
    throw new CustomerAccessDeniedError();
  }
}

export async function getCustomerAccount(
  session: AuthenticatedSession,
  tenant: TenantContext,
) {
  assertCustomer(session, tenant);
  const prisma = getPrismaClient();
  const [membership, profile, events] = await Promise.all([
    prisma.tenantMembership.findFirst({
      where: {
        tenantId: tenant.tenantId,
        userId: session.userId,
        active: true,
        type: "CUSTOMER",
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
    settings: currentPreferences(events),
    consentHistory: events.map((event) => ({
      channel: event.channel,
      granted: event.granted,
      policyVersion: event.policyVersion,
      recordedAt: event.recordedAt.toISOString(),
    })),
  };
}

function currentPreferences(
  events: readonly { channel: string; granted: boolean }[],
) {
  const preferences: Record<MarketingChannel, boolean> = {
    EMAIL: false,
    SMS: false,
    WHATSAPP: false,
  };
  const seen = new Set<string>();
  for (const event of events) {
    if (!seen.has(event.channel) && event.channel in preferences) {
      preferences[event.channel as MarketingChannel] = event.granted;
      seen.add(event.channel);
    }
  }
  return { marketing: preferences };
}

export async function updateCustomerProfile(
  session: AuthenticatedSession,
  tenant: TenantContext,
  displayName: string | null,
) {
  assertCustomer(session, tenant);
  const prisma = getPrismaClient();
  const membership = await prisma.tenantMembership.findFirst({
    where: {
      tenantId: tenant.tenantId,
      userId: session.userId,
      type: "CUSTOMER",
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
  assertCustomer(session, tenant);
  const prisma = getPrismaClient();
  const membership = await prisma.tenantMembership.findFirst({
    where: {
      tenantId: tenant.tenantId,
      userId: session.userId,
      type: "CUSTOMER",
      active: true,
    },
    select: { userId: true },
  });
  if (!membership) throw new CustomerAccessDeniedError();
  const latest = await prisma.customerConsentEvent.findMany({
    where: {
      tenantId: tenant.tenantId,
      userId: session.userId,
      purpose: "MARKETING_COMMUNICATIONS",
    },
    orderBy: { sequence: "desc" },
    select: { channel: true, granted: true },
  });
  const current = currentPreferences(latest).marketing;
  const events = MARKETING_CHANNELS.flatMap((channel) =>
    preferences[channel] !== undefined &&
    preferences[channel] !== current[channel]
      ? [
          {
            tenantId: tenant.tenantId,
            userId: session.userId,
            purpose: "MARKETING_COMMUNICATIONS" as const,
            channel,
            granted: preferences[channel]!,
            policyVersion: MARKETING_POLICY_VERSION,
          },
        ]
      : [],
  );
  if (events.length)
    await prisma.customerConsentEvent.createMany({ data: events });
  return { marketing: { ...current, ...preferences } };
}
