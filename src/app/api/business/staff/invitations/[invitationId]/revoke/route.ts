import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { NextRequest } from "next/server";
import { apiError } from "@/modules/identity/auth-http";
import { withPermission } from "@/modules/identity/authorization-http";
import { revokeStaffInvitation } from "@/modules/identity/invitation-service";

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
    (session, tenant) =>
      revokeStaffInvitation({
        session,
        tenant,
        invitationId,
        correlationId: randomUUID(),
      }),
  );
}
