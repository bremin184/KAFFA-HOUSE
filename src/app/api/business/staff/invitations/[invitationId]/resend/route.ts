import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { NextRequest } from "next/server";
import { getEnv } from "@/shared/config/env";
import { apiError } from "@/modules/identity/auth-http";
import { withPermission } from "@/modules/identity/authorization-http";
import {
  resendStaffInvitation,
  StaffInvitationsDisabledError,
} from "@/modules/identity/invitation-service";
import { DisabledStaffInvitationDeliveryAdapter } from "@/modules/identity/invitation-delivery";

interface InvitationRouteContext {
  readonly params: Promise<{ readonly invitationId: string }>;
}

export async function POST(
  request: NextRequest,
  context: InvitationRouteContext,
) {
  const { invitationId } = await context.params;
  if (!z.string().uuid().safeParse(invitationId).success) {
    return apiError(404, "NOT_FOUND", "Staff invitation not found");
  }
  return withPermission(
    request,
    "staff.invitation.manage",
    true,
    async (session, tenant) => {
      if (getEnv().NODE_ENV === "production") {
        throw new StaffInvitationsDisabledError();
      }
      return resendStaffInvitation({
        session,
        tenant,
        invitationId,
        correlationId: randomUUID(),
        delivery: new DisabledStaffInvitationDeliveryAdapter(),
      });
    },
  );
}
