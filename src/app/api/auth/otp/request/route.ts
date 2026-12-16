import { NextResponse } from "next/server";
import { z } from "zod";
import {
  apiError,
  readJsonBody,
  requestTenant,
  responseForUnexpectedError,
} from "@/modules/identity/auth-http";
import { requestCustomerOtp } from "@/modules/identity/auth-service";
import { hasTrustedOrigin } from "@/modules/identity/csrf";
import { createOtpProvider } from "@/modules/identity/otp-provider-factory";
import { getEnv } from "@/shared/config/env";
import { normalizePhoneE164 } from "@/modules/identity/security";

const requestSchema = z.object({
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
});

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const tenantResult = await requestTenant();
    if ("response" in tenantResult) return tenantResult.response;
    if (!hasTrustedOrigin(request, tenantResult.context)) {
      return apiError(403, "FORBIDDEN", "Request origin is not allowed");
    }

    const parsed = requestSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) {
      return apiError(400, "VALIDATION_FAILED", "Invalid request");
    }

    const env = getEnv();
    const result = await requestCustomerOtp({
      phoneNumber: parsed.data.phoneNumber,
      tenantId: tenantResult.context.tenantId,
      provider: createOtpProvider(env),
    });
    if (result.kind === "rate-limited") {
      return apiError(429, "RATE_LIMITED", "Try again later");
    }

    return NextResponse.json(
      {
        status: "accepted",
        challengeId: result.challengeId,
        message:
          "If the request can be completed, follow the verification instructions sent to the number.",
        ...(env.NODE_ENV === "development" && result.developmentCode
          ? { developmentCode: result.developmentCode }
          : {}),
      },
      { status: 202, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return responseForUnexpectedError(error);
  }
}
