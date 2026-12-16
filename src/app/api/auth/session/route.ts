import { NextResponse, type NextRequest } from "next/server";
import {
  apiError,
  requestSession,
  requestTenant,
  responseForUnexpectedError,
} from "@/modules/identity/auth-http";

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const tenantResult = await requestTenant();
    if ("response" in tenantResult) return tenantResult.response;
    const session = await requestSession(request, tenantResult.context);
    if (!session) {
      return apiError(401, "UNAUTHENTICATED", "Authentication required");
    }
    return NextResponse.json(
      {
        authenticated: true,
        membershipType: session.membershipType,
        expiresAt: session.expiresAt.toISOString(),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return responseForUnexpectedError(error);
  }
}
