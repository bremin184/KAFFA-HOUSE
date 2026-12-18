import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { getEnv } from "@/shared/config/env";
import { consumeRateLimits } from "./rate-limit";
import { getSessionSecret } from "./auth-secrets";
import { keyedHash } from "./security";
import { apiError, readJsonBody } from "./auth-http";
import { withPermission } from "./authorization-http";
import {
  issueStaffInvitation,
  resendStaffInvitation,
  StaffInvitationRateLimitedError,
  StaffInvitationsDisabledError,
} from "./invitation-service";
import {
  getStaffInvitationDeliveryAdapter,
  type StaffInvitationDeliveryPort,
} from "./invitation-delivery";

const createSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(320)
      .transform((value) => value.toLowerCase()),
    role: z.enum(["MANAGER", "STAFF"]),
  })
  .strict();

export async function handleCreateStaffInvitation(
  request: NextRequest,
  delivery: StaffInvitationDeliveryPort = getStaffInvitationDeliveryAdapter(),
) {
  const parsed = createSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_FAILED", "Invalid staff invitation");
  }
  return withPermission(
    request,
    "staff.invitation.manage",
    true,
    async (session, tenant) => {
      if (getEnv().NODE_ENV === "production") {
        throw new StaffInvitationsDisabledError();
      }
      const emailDigest = keyedHash(parsed.data.email, getSessionSecret());
      const allowed = await consumeRateLimits([
        {
          key: `staff-invitation-create:${tenant.tenantId}:${session.userId}:${emailDigest}`,
          limit: 5,
          windowMs: 15 * 60 * 1000,
        },
      ]);
      if (!allowed) throw new StaffInvitationRateLimitedError();
      return issueStaffInvitation({
        session,
        tenant,
        email: parsed.data.email,
        role: parsed.data.role,
        correlationId: randomUUID(),
        delivery,
      });
    },
    201,
  );
}

export async function handleResendStaffInvitation(
  request: NextRequest,
  context: { readonly params: Promise<{ readonly invitationId: string }> },
  delivery: StaffInvitationDeliveryPort = getStaffInvitationDeliveryAdapter(),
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
        delivery,
      });
    },
  );
}
