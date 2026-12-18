import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { apiError } from "@/modules/identity/auth-http";
import { withPermission } from "@/modules/identity/authorization-http";
import { listStaffInvitations } from "@/modules/identity/invitation-service";
import { handleCreateStaffInvitation } from "@/modules/identity/staff-invitation-routes";

const querySchema = z
  .object({
    after: z.string().uuid().optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();

export async function GET(request: NextRequest) {
  const entries = [...request.nextUrl.searchParams.entries()];
  if (entries.some(([key]) => key !== "after" && key !== "limit")) {
    return apiError(400, "VALIDATION_FAILED", "Invalid invitation query");
  }
  const parsed = querySchema.safeParse(Object.fromEntries(entries));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_FAILED", "Invalid invitation query");
  }

  return withPermission(
    request,
    "staff.invitation.manage",
    false,
    (session, tenant) =>
      listStaffInvitations({
        session,
        tenant,
        correlationId: randomUUID(),
        ...parsed.data,
      }),
  );
}

export async function POST(request: NextRequest) {
  return handleCreateStaffInvitation(request);
}
