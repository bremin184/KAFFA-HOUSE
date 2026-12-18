import type { NextRequest } from "next/server";
import { handleResendStaffInvitation } from "@/modules/identity/staff-invitation-routes";

interface InvitationRouteContext {
  readonly params: Promise<{ readonly invitationId: string }>;
}

export async function POST(
  request: NextRequest,
  context: InvitationRouteContext,
) {
  return handleResendStaffInvitation(request, context);
}
