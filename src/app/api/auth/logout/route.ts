import { NextResponse, type NextRequest } from "next/server";
import {
  apiError,
  clearSessionCookies,
  getSessionToken,
  hasValidCsrfToken,
  requestSession,
  requestTenant,
  responseForUnexpectedError,
} from "@/modules/identity/auth-http";
import { hasTrustedOrigin } from "@/modules/identity/csrf";
import { revokeSession } from "@/modules/identity/session";

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const tenantResult = await requestTenant();
    if ("response" in tenantResult) return tenantResult.response;
    if (!hasTrustedOrigin(request, tenantResult.context)) {
      return apiError(403, "FORBIDDEN", "Request origin is not allowed");
    }

    const session = await requestSession(request, tenantResult.context);
    if (session && !hasValidCsrfToken(request, session)) {
      return apiError(403, "FORBIDDEN", "CSRF validation failed");
    }
    if (session) await revokeSession(getSessionToken(request));

    const response = new NextResponse(null, { status: 204 });
    clearSessionCookies(response);
    return response;
  } catch (error) {
    return responseForUnexpectedError(error);
  }
}
