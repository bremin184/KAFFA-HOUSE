import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { getEnv } from "@/shared/config/env";
import { consumeRateLimits } from "@/modules/identity/rate-limit";
import { getSessionSecret } from "@/modules/identity/auth-secrets";
import { keyedHash } from "@/modules/identity/security";
import { apiError, readJsonBody } from "@/modules/identity/auth-http";
import { withPermission } from "@/modules/identity/authorization-http";
import {
  listStaffInvitations,
  issueStaffInvitation,
  StaffInvitationRateLimitedError,
  StaffInvitationsDisabledError,
} from "@/modules/identity/invitation-service";
import { DisabledStaffInvitationDeliveryAdapter } from "@/modules/identity/invitation-delivery";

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
        delivery: new DisabledStaffInvitationDeliveryAdapter(),
      });
    },
    201,
  );
}
