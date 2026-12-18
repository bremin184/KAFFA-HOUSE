import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const STAFF_INVITATION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

/** 32 random bytes encode to 43 unpadded base64url characters. */
export function createStaffInvitationToken(): string {
  return randomBytes(32).toString("base64url");
}

export function digestStaffInvitationToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function safeDigestEqual(left: string, right: string): boolean {
  if (!/^[a-f\d]{64}$/i.test(left) || !/^[a-f\d]{64}$/i.test(right)) {
    return false;
  }
  return timingSafeEqual(Buffer.from(left, "hex"), Buffer.from(right, "hex"));
}

export function maskInvitationEmail(email: string): string {
  const separator = email.lastIndexOf("@");
  if (separator <= 0 || separator === email.length - 1) return "***";
  return `${email[0]}***${email.slice(separator)}`;
}

export function canAcceptStaffInvitation(
  status: string,
  expiresAt: Date,
  now: Date,
): boolean {
  return status === "DELIVERED" && now.getTime() < expiresAt.getTime();
}
