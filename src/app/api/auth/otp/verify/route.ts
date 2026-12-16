import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  apiError,
  readJsonBody,
  requestTenant,
  responseForUnexpectedError,
  setSessionCookies,
  getSessionToken,
} from "@/modules/identity/auth-http";
import { verifyCustomerOtp } from "@/modules/identity/auth-service";
import { hasTrustedOrigin } from "@/modules/identity/csrf";
import { normalizePhoneE164 } from "@/modules/identity/security";

const verifySchema = z.object({
  challengeId: z.string().uuid(),
  phoneNumber: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .transform((value, context) => {
      try {
        return normalizePhoneE164(value);
      } catch {
        context.addIssue({ code: "custom", message: "Invalid phone number" });
        return z.NEVER;
      }
    }),
  code: z.string().regex(/^\d{6}$/),
  purpose: z.string().min(1).max(64),
});

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const tenantResult = await requestTenant();
    if ("response" in tenantResult) return tenantResult.response;
    if (!hasTrustedOrigin(request, tenantResult.context)) {
      return apiError(403, "FORBIDDEN", "Request origin is not allowed");
    }

    const parsed = verifySchema.safeParse(await readJsonBody(request));
    if (!parsed.success) {
      return apiError(400, "VALIDATION_FAILED", "Invalid request");
    }

    const result = await verifyCustomerOtp({
      ...parsed.data,
      tenantId: tenantResult.context.tenantId,
      previousToken: getSessionToken(request),
    });
    if (result.kind === "rate-limited") {
      return apiError(429, "RATE_LIMITED", "Try again later");
    }
    if (result.kind === "rejected") {
      return apiError(401, "UNAUTHENTICATED", "Invalid verification code");
    }

    const response = NextResponse.json(
      { authenticated: true },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
    setSessionCookies(response, result.credentials);
    return response;
  } catch (error) {
    return responseForUnexpectedError(error);
  }
}
