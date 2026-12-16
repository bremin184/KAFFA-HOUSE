import "server-only";
import { getPrismaClient } from "@/shared/database/prisma";
import { getSessionSecret } from "./auth-secrets";
import { keyedHash } from "./security";

export interface RateLimitRule {
  readonly key: string;
  readonly limit: number;
  readonly windowMs: number;
}

/** Atomically consume a PostgreSQL-backed rate-limit bucket. */
export async function consumeRateLimits(
  rules: readonly RateLimitRule[],
): Promise<boolean> {
  const prisma = getPrismaClient();
  const secret = getSessionSecret();
  const now = new Date();

  await prisma.$executeRaw`
    DELETE FROM otp_challenges
    WHERE id IN (
      SELECT id FROM otp_challenges
      WHERE expires_at <= CURRENT_TIMESTAMP - interval '1 day'
         OR consumed_at <= CURRENT_TIMESTAMP - interval '1 day'
      ORDER BY expires_at
      LIMIT 100
    )
  `;
  await prisma.$executeRaw`
    DELETE FROM auth_sessions
    WHERE id IN (
      SELECT id FROM auth_sessions
      WHERE expires_at <= CURRENT_TIMESTAMP - interval '30 days'
         OR revoked_at <= CURRENT_TIMESTAMP - interval '30 days'
      ORDER BY expires_at
      LIMIT 100
    )
  `;
  await prisma.$executeRaw`
    DELETE FROM auth_rate_limit_buckets
    WHERE key_hash IN (
      SELECT key_hash FROM auth_rate_limit_buckets
      WHERE expires_at <= ${now}
      ORDER BY expires_at
      LIMIT 100
    )
  `;

  for (const rule of rules) {
    const keyHash = keyedHash(rule.key, secret);
    const rows = await prisma.$queryRaw<Array<{ count: number }>>`
      INSERT INTO auth_rate_limit_buckets
        (key_hash, window_started_at, expires_at, count, updated_at)
      VALUES
        (${keyHash}, ${now}, ${new Date(now.getTime() + rule.windowMs)}, 1, ${now})
      ON CONFLICT (key_hash) DO UPDATE SET
        window_started_at = CASE
          WHEN auth_rate_limit_buckets.window_started_at <= now() - ${rule.windowMs} * interval '1 millisecond'
            THEN EXCLUDED.window_started_at
          ELSE auth_rate_limit_buckets.window_started_at
        END,
        expires_at = EXCLUDED.expires_at,
        count = CASE
          WHEN auth_rate_limit_buckets.window_started_at <= now() - ${rule.windowMs} * interval '1 millisecond'
            THEN 1
          ELSE auth_rate_limit_buckets.count + 1
        END,
        updated_at = EXCLUDED.updated_at
      WHERE
        auth_rate_limit_buckets.window_started_at <= now() - ${rule.windowMs} * interval '1 millisecond'
        OR auth_rate_limit_buckets.count < ${rule.limit}
      RETURNING count
    `;
    if (rows.length === 0) return false;
  }
  return true;
}
