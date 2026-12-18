import type { Prisma } from "@/generated/prisma/client";

export const MARKETING_POLICY_VERSION = "pending-owner-approval-v1";
export const MARKETING_DISCLOSURE_STATUS = "PENDING_OWNER_APPROVAL" as const;
export const MARKETING_CHANNELS = ["EMAIL", "SMS", "WHATSAPP"] as const;
export type MarketingChannel = (typeof MARKETING_CHANNELS)[number];

export class CustomerAccessDeniedError extends Error {}

export function currentMarketingPreferences(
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

/** Apply explicit choices under a per-customer consent-stream transaction lock. */
export async function recordMarketingPreferences(
  transaction: Prisma.TransactionClient,
  tenantId: string,
  userId: string,
  preferences: Partial<Record<MarketingChannel, boolean>>,
) {
  const memberships = await transaction.$queryRaw<
    Array<{ type: string; active: boolean }>
  >`SELECT type::text AS type, active
    FROM tenant_memberships
    WHERE tenant_id = ${tenantId}::uuid AND user_id = ${userId}::uuid
    FOR SHARE`;
  if (memberships[0]?.type !== "CUSTOMER" || memberships[0]?.active !== true) {
    throw new CustomerAccessDeniedError();
  }

  await transaction.$queryRaw<Array<{ locked: boolean }>>`
    SELECT pg_advisory_xact_lock(
      hashtextextended(
        ${`customer-consent:${tenantId}:${userId}:MARKETING_COMMUNICATIONS`},
        0
      )
    ) IS NULL AS locked
  `;

  const latest = await transaction.customerConsentEvent.findMany({
    where: {
      tenantId,
      userId,
      purpose: "MARKETING_COMMUNICATIONS",
    },
    orderBy: { sequence: "desc" },
    select: { channel: true, granted: true },
  });
  const current = currentMarketingPreferences(latest).marketing;

  // Record every explicit value, including unchanged state, so a concurrent
  // grant or withdrawal is never lost from the audit trail.
  const events = MARKETING_CHANNELS.flatMap((channel) =>
    preferences[channel] !== undefined
      ? [
          {
            tenantId,
            userId,
            purpose: "MARKETING_COMMUNICATIONS" as const,
            channel,
            granted: preferences[channel]!,
            policyVersion: MARKETING_POLICY_VERSION,
          },
        ]
      : [],
  );
  if (events.length)
    await transaction.customerConsentEvent.createMany({ data: events });

  return { marketing: { ...current, ...preferences } };
}
