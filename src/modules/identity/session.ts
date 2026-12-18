import "server-only";
import { hashSessionToken } from "./security";
import { getPrismaClient } from "@/shared/database/prisma";
import type { TenantContext } from "@/modules/tenancy/tenant-context";
import { getEnv } from "@/shared/config/env";
import { authCookieConfiguration } from "./auth-policy";
import type { MembershipRole } from "./permissions";

export const SESSION_LIFETIME_MS = 12 * 60 * 60 * 1000;

export function getAuthCookieNames(): {
  session: string;
  csrf: string;
} {
  const cookie = authCookieConfiguration(getEnv());
  return { session: cookie.sessionName, csrf: cookie.csrfName };
}

export interface AuthenticatedSession {
  readonly id: string;
  readonly userId: string;
  readonly tenantId: string;
  readonly role: MembershipRole;
  readonly csrfTokenHash: string;
  readonly expiresAt: Date;
}

export async function findAuthenticatedSession(
  token: string | undefined,
  tenant: TenantContext,
): Promise<AuthenticatedSession | null> {
  if (!token || token.length > 128) return null;
  const session = await getPrismaClient().authSession.findFirst({
    where: {
      tokenHash: hashSessionToken(token),
      tenantId: tenant.tenantId,
      revokedAt: null,
      expiresAt: { gt: new Date() },
      membership: { active: true },
    },
    select: {
      id: true,
      userId: true,
      tenantId: true,
      csrfTokenHash: true,
      expiresAt: true,
      membership: { select: { role: true } },
    },
  });
  return session
    ? {
        id: session.id,
        userId: session.userId,
        tenantId: session.tenantId,
        csrfTokenHash: session.csrfTokenHash,
        expiresAt: session.expiresAt,
        role: session.membership.role,
      }
    : null;
}

export async function revokeSession(token: string | undefined): Promise<void> {
  if (!token || token.length > 128) return;
  await getPrismaClient().authSession.updateMany({
    where: { tokenHash: hashSessionToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
