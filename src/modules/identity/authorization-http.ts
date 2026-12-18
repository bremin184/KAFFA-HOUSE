import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { TenantContext } from "@/modules/tenancy/tenant-context";
import { consumeRateLimits } from "./rate-limit";
import { hasTrustedOrigin } from "./csrf";
import {
  apiError,
  hasValidCsrfToken,
  requestSession,
  requestTenant,
  responseForUnexpectedError,
} from "./auth-http";
import { hasPermission, type PermissionId } from "./permissions";
import type { AuthenticatedSession } from "./session";
import {
  MembershipAuthorityChangedError,
  MembershipNotFoundError,
} from "./membership-service";
import {
  StaffInvitationAuthorityChangedError,
  StaffInvitationNotFoundError,
  StaffInvitationPendingError,
  StaffInvitationRateLimitedError,
  StaffInvitationsDisabledError,
} from "./invitation-service";
import { StaffInvitationDeliveryUnavailableError } from "./invitation-delivery";

export async function withPermission(
  request: NextRequest,
  permission: PermissionId,
  mutation: boolean,
  work: (
    session: AuthenticatedSession,
    tenant: TenantContext,
  ) => Promise<unknown>,
  successStatus = 200,
): Promise<NextResponse> {
  try {
    const tenantResult = await requestTenant();
    if ("response" in tenantResult) return tenantResult.response;
    if (mutation && !hasTrustedOrigin(request, tenantResult.context)) {
      return apiError(403, "FORBIDDEN", "Request origin is not allowed");
    }

    const session = await requestSession(request, tenantResult.context);
    if (!session) {
      return apiError(401, "UNAUTHENTICATED", "Authentication required");
    }
    if (session.tenantId !== tenantResult.context.tenantId) {
      return apiError(403, "FORBIDDEN", "Access denied");
    }
    if (!hasPermission(session.role, permission)) {
      return apiError(403, "FORBIDDEN", "Access denied");
    }
    if (mutation && !hasValidCsrfToken(request, session)) {
      return apiError(403, "FORBIDDEN", "CSRF validation failed");
    }
    if (
      mutation &&
      !(await consumeRateLimits([
        {
          key: `membership-admin:${tenantResult.context.tenantId}:${session.userId}`,
          limit: 30,
          windowMs: 60_000,
        },
      ]))
    ) {
      return apiError(429, "RATE_LIMITED", "Too many requests");
    }

    const result = await work(session, tenantResult.context);
    return NextResponse.json(result, {
      status: successStatus,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof MembershipNotFoundError) {
      return apiError(404, "NOT_FOUND", "Membership not found");
    }
    if (error instanceof MembershipAuthorityChangedError) {
      return apiError(403, "FORBIDDEN", "Access denied");
    }
    if (error instanceof StaffInvitationPendingError) {
      return apiError(
        409,
        "INVITATION_PENDING",
        "An invitation cannot be created for this address",
      );
    }
    if (error instanceof StaffInvitationNotFoundError) {
      return apiError(404, "NOT_FOUND", "Staff invitation not found");
    }
    if (error instanceof StaffInvitationAuthorityChangedError) {
      return apiError(403, "FORBIDDEN", "Access denied");
    }
    if (error instanceof StaffInvitationDeliveryUnavailableError) {
      return apiError(
        503,
        "INVITATION_DELIVERY_UNAVAILABLE",
        "Invitation delivery is unavailable",
      );
    }
    if (error instanceof StaffInvitationsDisabledError) {
      return apiError(
        503,
        "INVITATIONS_DISABLED",
        "Staff invitations are unavailable",
      );
    }
    if (error instanceof StaffInvitationRateLimitedError) {
      return apiError(429, "RATE_LIMITED", "Too many requests");
    }
    return responseForUnexpectedError(error);
  }
}
