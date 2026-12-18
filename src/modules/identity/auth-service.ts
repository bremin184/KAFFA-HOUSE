import "server-only";
import { randomUUID } from "node:crypto";
import { getEnv } from "@/shared/config/env";
import { getPrismaClient } from "@/shared/database/prisma";
import { getSessionSecret } from "./auth-secrets";
import { consumeRateLimits } from "./rate-limit";
import {
  createCsrfToken,
  createOtpCode,
  createSessionToken,
  hashPassword,
  hashSessionToken,
  keyedHash,
  normalizeEmail,
  normalizePhoneE164,
  safeHexEqual,
  verifyPassword,
} from "./security";
import type { OtpProvider } from "./otp-provider";
import { OtpProviderUnavailableError } from "./otp-provider";
import { SESSION_LIFETIME_MS } from "./session";
import { isPasswordAuthenticationAllowed } from "./auth-policy";

const OTP_LIFETIME_MS = 5 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const AUTH_RATE_WINDOW_MS = 15 * 60 * 1000;
const OTP_REQUEST_WINDOW_MS = 10 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

export interface SessionCredentials {
  readonly token: string;
  readonly csrfToken: string;
  readonly expiresAt: Date;
}

export type AuthenticationResult =
  | { readonly kind: "authenticated"; readonly credentials: SessionCredentials }
  | { readonly kind: "rejected" }
  | { readonly kind: "rate-limited" };

function rateKey(...parts: string[]): string {
  return parts.join(":");
}

function phoneHash(phoneNumber: string, secret: string): string {
  return keyedHash(`otp-phone:${phoneNumber}`, secret);
}

function otpCodeHash(input: {
  id: string;
  tenantId: string;
  purpose: string;
  phoneHash: string;
  code: string;
  secret: string;
}): string {
  return keyedHash(
    `otp:${input.id}:${input.tenantId}:${input.purpose}:${input.phoneHash}:${input.code}`,
    input.secret,
  );
}

async function issueSession(input: {
  userId: string;
  tenantId: string;
  csrfSecret: string;
  previousToken?: string;
}): Promise<SessionCredentials> {
  const prisma = getPrismaClient();
  const token = createSessionToken();
  const csrfToken = createCsrfToken();
  const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);
  const tokenHash = hashSessionToken(token);
  const csrfTokenHash = keyedHash(`csrf:${csrfToken}`, input.csrfSecret);

  await prisma.$transaction(async (transaction) => {
    if (input.previousToken) {
      await transaction.authSession.updateMany({
        where: {
          tokenHash: hashSessionToken(input.previousToken),
          tenantId: input.tenantId,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });
    }
    await transaction.authSession.create({
      data: {
        userId: input.userId,
        tenantId: input.tenantId,
        tokenHash,
        csrfTokenHash,
        expiresAt,
      },
    });
  });

  return { token, csrfToken, expiresAt };
}

let dummyPasswordHash: Promise<string> | undefined;
async function getDummyPasswordHash(): Promise<string> {
  if (!dummyPasswordHash) {
    dummyPasswordHash = hashPassword(createSessionToken());
  }
  return dummyPasswordHash;
}

export async function authenticatePassword(input: {
  email: string;
  password: string;
  tenantId: string;
  previousToken?: string;
}): Promise<AuthenticationResult> {
  const email = normalizeEmail(input.email);
  const prisma = getPrismaClient();
  const allowed = await consumeRateLimits([
    {
      key: rateKey(
        "password-login",
        input.tenantId,
        keyedHash(email, getSessionSecret()),
      ),
      limit: 8,
      windowMs: AUTH_RATE_WINDOW_MS,
    },
    {
      key: rateKey("password-login-tenant", input.tenantId),
      limit: 120,
      windowMs: AUTH_RATE_WINDOW_MS,
    },
  ]);
  if (!allowed) return { kind: "rate-limited" };

  const identity = await prisma.authIdentity.findUnique({
    where: { kind_identifier: { kind: "EMAIL_PASSWORD", identifier: email } },
    select: {
      passwordHash: true,
      user: {
        select: {
          id: true,
          isDemo: true,
          memberships: {
            where: { tenantId: input.tenantId, active: true },
            select: { role: true },
          },
        },
      },
    },
  });
  const hash = identity?.passwordHash ?? (await getDummyPasswordHash());
  const passwordMatches = await verifyPassword(hash, input.password);
  const membership = identity?.user.memberships[0];
  const membershipAllowed = isPasswordAuthenticationAllowed({
    membershipRole: membership?.role,
    isDemoUser: identity?.user.isDemo === true,
    demoMode: getEnv().DEMO_MODE,
  });

  if (
    !identity ||
    !identity.passwordHash ||
    !passwordMatches ||
    !membership ||
    !membershipAllowed
  ) {
    return { kind: "rejected" };
  }

  return {
    kind: "authenticated",
    credentials: await issueSession({
      userId: identity.user.id,
      tenantId: input.tenantId,
      csrfSecret: getSessionSecret(),
      previousToken: input.previousToken,
    }),
  };
}

export async function requestCustomerOtp(input: {
  phoneNumber: string;
  tenantId: string;
  provider: OtpProvider;
}): Promise<
  | {
      readonly kind: "sent";
      readonly challengeId: string;
      readonly developmentCode?: string;
    }
  | { readonly kind: "rate-limited" }
> {
  const normalizedPhone = normalizePhoneE164(input.phoneNumber);
  const secret = getSessionSecret();
  const phoneDigest = phoneHash(normalizedPhone, secret);
  const allowed = await consumeRateLimits([
    {
      key: rateKey("otp-request", input.tenantId, phoneDigest),
      limit: 3,
      windowMs: OTP_REQUEST_WINDOW_MS,
    },
    {
      key: rateKey("otp-request-tenant", input.tenantId),
      limit: 120,
      windowMs: OTP_REQUEST_WINDOW_MS,
    },
  ]);
  if (!allowed) return { kind: "rate-limited" };

  const prisma = getPrismaClient();
  const now = new Date();
  const id = randomUUID();
  const code = createOtpCode();
  const expiresAt = new Date(now.getTime() + OTP_LIFETIME_MS);
  const challengeCreated = await prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw<Array<{ acquired: boolean }>>`
      SELECT pg_advisory_xact_lock(
        hashtextextended(${`otp-request:${input.tenantId}:${phoneDigest}`}, 0)
      ) IS NULL AS acquired
    `;
    const recent = await transaction.otpChallenge.findFirst({
      where: {
        tenantId: input.tenantId,
        phoneHash: phoneDigest,
        purpose: "CUSTOMER_AUTHENTICATION",
        consumedAt: null,
        resendAfter: { gt: now },
      },
      select: { id: true },
    });
    if (recent) return false;

    await transaction.otpChallenge.updateMany({
      where: {
        tenantId: input.tenantId,
        phoneHash: phoneDigest,
        purpose: "CUSTOMER_AUTHENTICATION",
        consumedAt: null,
      },
      data: { consumedAt: now },
    });
    await transaction.otpChallenge.create({
      data: {
        id,
        tenantId: input.tenantId,
        purpose: "CUSTOMER_AUTHENTICATION",
        phoneHash: phoneDigest,
        codeHash: otpCodeHash({
          id,
          tenantId: input.tenantId,
          purpose: "CUSTOMER_AUTHENTICATION",
          phoneHash: phoneDigest,
          code,
          secret,
        }),
        expiresAt,
        resendAfter: new Date(now.getTime() + OTP_RESEND_COOLDOWN_MS),
        maxAttempts: OTP_MAX_ATTEMPTS,
      },
    });
    return true;
  });
  if (!challengeCreated) return { kind: "rate-limited" };

  try {
    const delivery = await input.provider.sendVerificationCode({
      phoneNumber: normalizedPhone,
      code,
      expiresAt,
    });
    return {
      kind: "sent",
      challengeId: id,
      ...(getEnv().NODE_ENV === "development" && delivery.developmentCode
        ? { developmentCode: delivery.developmentCode }
        : {}),
    };
  } catch {
    await prisma.otpChallenge.updateMany({
      where: { id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    throw new OtpProviderUnavailableError();
  }
}

export async function verifyCustomerOtp(input: {
  challengeId: string;
  phoneNumber: string;
  code: string;
  purpose: string;
  tenantId: string;
  previousToken?: string;
}): Promise<AuthenticationResult> {
  const normalizedPhone = normalizePhoneE164(input.phoneNumber);
  const secret = getSessionSecret();
  const phoneDigest = phoneHash(normalizedPhone, secret);
  const allowed = await consumeRateLimits([
    {
      key: rateKey("otp-verify-phone", input.tenantId, phoneDigest),
      limit: 10,
      windowMs: AUTH_RATE_WINDOW_MS,
    },
    {
      key: rateKey("otp-verify-challenge", input.challengeId),
      limit: OTP_MAX_ATTEMPTS,
      windowMs: OTP_LIFETIME_MS,
    },
  ]);
  if (!allowed) return { kind: "rate-limited" };
  if (input.purpose !== "CUSTOMER_AUTHENTICATION") {
    return { kind: "rejected" };
  }

  const prisma = getPrismaClient();
  const now = new Date();
  const expectedCodeHash = otpCodeHash({
    id: input.challengeId,
    tenantId: input.tenantId,
    purpose: input.purpose,
    phoneHash: phoneDigest,
    code: input.code,
    secret,
  });

  const result = await prisma.$transaction(async (transaction) => {
    const challenge = await transaction.otpChallenge.findFirst({
      where: { id: input.challengeId, tenantId: input.tenantId },
      select: {
        purpose: true,
        phoneHash: true,
        codeHash: true,
        attempts: true,
        maxAttempts: true,
        expiresAt: true,
        consumedAt: true,
      },
    });
    if (
      !challenge ||
      challenge.purpose !== "CUSTOMER_AUTHENTICATION" ||
      challenge.consumedAt ||
      challenge.expiresAt <= now ||
      challenge.attempts >= challenge.maxAttempts ||
      !safeHexEqual(challenge.phoneHash, phoneDigest)
    ) {
      return { kind: "rejected" as const };
    }

    if (!safeHexEqual(challenge.codeHash, expectedCodeHash)) {
      const finalAttempt = challenge.attempts + 1 >= challenge.maxAttempts;
      await transaction.otpChallenge.updateMany({
        where: {
          id: input.challengeId,
          tenantId: input.tenantId,
          consumedAt: null,
          expiresAt: { gt: now },
          attempts: { lt: OTP_MAX_ATTEMPTS },
        },
        data: {
          attempts: { increment: 1 },
          ...(finalAttempt ? { consumedAt: now } : {}),
        },
      });
      return { kind: "rejected" as const };
    }

    const consumed = await transaction.otpChallenge.updateMany({
      where: {
        id: input.challengeId,
        tenantId: input.tenantId,
        purpose: "CUSTOMER_AUTHENTICATION",
        phoneHash: phoneDigest,
        consumedAt: null,
        expiresAt: { gt: now },
        attempts: { lt: OTP_MAX_ATTEMPTS },
      },
      data: { consumedAt: now, attempts: { increment: 1 } },
    });
    if (consumed.count !== 1) return { kind: "rejected" as const };

    const identity = await transaction.authIdentity.findUnique({
      where: {
        kind_identifier: {
          kind: "PHONE_OTP",
          identifier: normalizedPhone,
        },
      },
      select: {
        userId: true,
        user: {
          select: {
            memberships: {
              where: {
                tenantId: input.tenantId,
                role: "CUSTOMER",
                active: true,
              },
              select: { userId: true },
            },
          },
        },
      },
    });
    if (!identity || identity.user.memberships.length === 0) {
      return { kind: "rejected" as const };
    }
    await transaction.authIdentity.updateMany({
      where: {
        kind: "PHONE_OTP",
        identifier: normalizedPhone,
        verifiedAt: null,
      },
      data: { verifiedAt: now },
    });

    const token = createSessionToken();
    const csrfToken = createCsrfToken();
    const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);
    await transaction.authSession.create({
      data: {
        userId: identity.userId,
        tenantId: input.tenantId,
        tokenHash: hashSessionToken(token),
        csrfTokenHash: keyedHash(`csrf:${csrfToken}`, secret),
        expiresAt,
      },
    });
    if (input.previousToken) {
      await transaction.authSession.updateMany({
        where: {
          tokenHash: hashSessionToken(input.previousToken),
          tenantId: input.tenantId,
          revokedAt: null,
        },
        data: { revokedAt: now },
      });
    }
    return {
      kind: "authenticated" as const,
      credentials: { token, csrfToken, expiresAt },
    };
  });
  return result;
}
