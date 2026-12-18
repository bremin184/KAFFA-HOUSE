import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  apiError,
  hasValidCsrfToken,
  requestSession,
  requestTenant,
  responseForUnexpectedError,
} from "@/modules/identity/auth-http";
import { hasTrustedOrigin } from "@/modules/identity/csrf";
import {
  hasPermission,
  type PermissionId,
} from "@/modules/identity/permissions";
import { consumeRateLimits } from "@/modules/identity/rate-limit";
import { CustomerAccessDeniedError } from "./account";
import type { AuthenticatedSession } from "@/modules/identity/session";
import type { TenantContext } from "@/modules/tenancy/tenant-context";

export const profileBody = z
  .object({ displayName: z.string().trim().min(1).max(80).nullable() })
  .strict();
export const settingsBody = z
  .object({
    marketing: z
      .object({
        email: z.boolean().optional(),
        sms: z.boolean().optional(),
        whatsapp: z.boolean().optional(),
      })
      .strict()
      .refine((value) => Object.keys(value).length > 0),
  })
  .strict();

export async function withCustomer(
  request: NextRequest,
  mutation: boolean,
  permission: PermissionId,
  work: (
    session: AuthenticatedSession,
    tenant: TenantContext,
  ) => Promise<unknown>,
): Promise<NextResponse> {
  try {
    const tenantResult = await requestTenant();
    if ("response" in tenantResult) return tenantResult.response;
    if (mutation && !hasTrustedOrigin(request, tenantResult.context))
      return apiError(403, "FORBIDDEN", "Request origin is not allowed");
    const session = await requestSession(request, tenantResult.context);
    if (!session)
      return apiError(401, "UNAUTHENTICATED", "Authentication required");
    if (!hasPermission(session.role, permission))
      return apiError(403, "FORBIDDEN", "Customer access required");
    if (mutation && !hasValidCsrfToken(request, session))
      return apiError(403, "FORBIDDEN", "CSRF validation failed");
    if (
      mutation &&
      !(await consumeRateLimits([
        {
          key: `customer-account:${tenantResult.context.tenantId}:${session.userId}`,
          limit: 30,
          windowMs: 60_000,
        },
      ]))
    )
      return apiError(429, "RATE_LIMITED", "Too many requests");
    const result = await work(session, tenantResult.context);
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof CustomerAccessDeniedError)
      return apiError(403, "FORBIDDEN", "Customer access required");
    return responseForUnexpectedError(error);
  }
}

export async function jsonBody(request: NextRequest): Promise<unknown | null> {
  if (
    !/^application\/json(?:\s*;|$)/i.test(
      request.headers.get("content-type") ?? "",
    )
  )
    return null;
  if (Number(request.headers.get("content-length") ?? 0) > 8192) return null;
  try {
    const text = await request.text();
    return text.length <= 8192 ? (JSON.parse(text) as unknown) : null;
  } catch {
    return null;
  }
}
