import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getEnv } from "@/shared/config/env";
import { consumeRateLimits } from "@/modules/identity/rate-limit";
import { getSessionSecret } from "@/modules/identity/auth-secrets";
import { keyedHash } from "@/modules/identity/security";
import {
  apiError,
  readJsonBody,
  requestTenant,
  responseForUnexpectedError,
  setSessionCookies,
} from "@/modules/identity/auth-http";
import { hasTrustedOrigin } from "@/modules/identity/csrf";
import { acceptStaffInvitation } from "@/modules/identity/invitation-service";
import { digestStaffInvitationToken } from "@/modules/identity/invitation-security";

const acceptSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(320)
      .transform((value) => value.toLowerCase()),
    password: z.string().min(1).max(1024),
    token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  })
  .strict();

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const tenantResult = await requestTenant();
    if ("response" in tenantResult) return tenantResult.response;
    if (!hasTrustedOrigin(request, tenantResult.context)) {
      return apiError(403, "FORBIDDEN", "Request origin is not allowed");
    }
    if (getEnv().NODE_ENV === "production") {
      return apiError(
        503,
        "INVITATIONS_DISABLED",
        "Staff invitations are unavailable",
      );
    }
    const parsed = acceptSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) {
      return apiError(400, "INVITATION_INVALID", "Invitation is invalid");
    }

    const tokenDigest = digestStaffInvitationToken(parsed.data.token);
    const secret = getSessionSecret();
    const emailDigest = keyedHash(parsed.data.email, secret);
    const allowed = await consumeRateLimits([
      {
        key: `staff-invitation-accept-token:${tenantResult.context.tenantId}:${keyedHash(tokenDigest, secret)}`,
        limit: 5,
        windowMs: 15 * 60 * 1000,
      },
      {
        key: `staff-invitation-accept-email:${tenantResult.context.tenantId}:${emailDigest}`,
        limit: 8,
        windowMs: 15 * 60 * 1000,
      },
      {
        key: `staff-invitation-accept-tenant:${tenantResult.context.tenantId}`,
        limit: 120,
        windowMs: 15 * 60 * 1000,
      },
    ]);
    if (!allowed) return apiError(429, "RATE_LIMITED", "Try again later");

    const result = await acceptStaffInvitation({
      tenant: tenantResult.context,
      email: parsed.data.email,
      password: parsed.data.password,
      token: parsed.data.token,
      correlationId: randomUUID(),
    });
    if (result.kind !== "accepted") {
      return apiError(400, "INVITATION_INVALID", "Invitation is invalid");
    }
    const response = NextResponse.json(
      { accepted: true },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
    setSessionCookies(response, result.credentials);
    return response;
  } catch (error) {
    return responseForUnexpectedError(error);
  }
}
