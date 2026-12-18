import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { NextRequest } from "next/server";
import { readJsonBody, apiError } from "@/modules/identity/auth-http";
import { withPermission } from "@/modules/identity/authorization-http";
import { changeStaffMembership } from "@/modules/identity/membership-service";

const membershipChangeSchema = z.union([
  z.object({ active: z.boolean() }).strict(),
  z.object({ role: z.enum(["MANAGER", "STAFF"]) }).strict(),
]);

interface MembershipRouteContext {
  readonly params: Promise<{ readonly userId: string }>;
}

export async function PATCH(
  request: NextRequest,
  context: MembershipRouteContext,
) {
  const { userId } = await context.params;
  if (!z.string().uuid().safeParse(userId).success) {
    return apiError(404, "NOT_FOUND", "Membership not found");
  }

  const parsed = membershipChangeSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_FAILED", "Invalid membership update");
  }
  const permission =
    "role" in parsed.data
      ? "membership.role.assign"
      : parsed.data.active
        ? "membership.activate"
        : "membership.deactivate";

  return withPermission(request, permission, true, (session, tenant) =>
    changeStaffMembership({
      actor: session,
      targetUserId: userId,
      tenant,
      change: parsed.data,
      correlationId: randomUUID(),
    }),
  );
}
