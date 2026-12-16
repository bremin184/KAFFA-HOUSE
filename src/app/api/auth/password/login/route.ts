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
import { authenticatePassword } from "@/modules/identity/auth-service";
import { hasTrustedOrigin } from "@/modules/identity/csrf";

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(320)
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(1_024),
});

function fieldErrors(error: z.ZodError): Record<string, string[]> {
  return error.issues.reduce<Record<string, string[]>>((result, issue) => {
    const key = String(issue.path[0] ?? "request");
    result[key] = [...(result[key] ?? []), "Invalid value"];
    return result;
  }, {});
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const tenantResult = await requestTenant();
    if ("response" in tenantResult) return tenantResult.response;
    if (!hasTrustedOrigin(request, tenantResult.context)) {
      return apiError(403, "FORBIDDEN", "Request origin is not allowed");
    }

    const parsed = loginSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) {
      return apiError(
        400,
        "VALIDATION_FAILED",
        "Check the submitted fields",
        fieldErrors(parsed.error),
      );
    }

    const result = await authenticatePassword({
      email: parsed.data.email,
      password: parsed.data.password,
      tenantId: tenantResult.context.tenantId,
      previousToken: getSessionToken(request),
    });
    if (result.kind === "rate-limited") {
      return apiError(429, "RATE_LIMITED", "Try again later");
    }
    if (result.kind === "rejected") {
      return apiError(401, "UNAUTHENTICATED", "Invalid credentials");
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
