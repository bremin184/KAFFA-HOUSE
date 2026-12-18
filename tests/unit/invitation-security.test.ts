import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  STAFF_INVITATION_LIFETIME_MS,
  canAcceptStaffInvitation,
  createStaffInvitationToken,
  digestStaffInvitationToken,
  maskInvitationEmail,
  safeDigestEqual,
} from "../../src/modules/identity/invitation-security";

describe("staff invitation security primitives", () => {
  it("generates a unique 256-bit token and stores only its SHA-256 digest", () => {
    const tokens = Array.from({ length: 8 }, createStaffInvitationToken);
    expect(new Set(tokens).size).toBe(tokens.length);
    for (const token of tokens) {
      expect(Buffer.from(token, "base64url")).toHaveLength(32);
      const digest = digestStaffInvitationToken(token);
      expect(digest).toBe(createHash("sha256").update(token).digest("hex"));
      expect(digest).not.toContain(token);
      expect(safeDigestEqual(digest, digest)).toBe(true);
    }
    expect(STAFF_INVITATION_LIFETIME_MS).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it("uses strict less-than expiry and masks email addresses for owner lists", () => {
    const expiresAt = new Date("2026-12-25T12:00:00.000Z");
    expect(
      canAcceptStaffInvitation(
        "DELIVERED",
        expiresAt,
        new Date("2026-12-25T11:59:59.999Z"),
      ),
    ).toBe(true);
    expect(canAcceptStaffInvitation("DELIVERED", expiresAt, expiresAt)).toBe(
      false,
    );
    expect(
      canAcceptStaffInvitation(
        "REVOKED",
        expiresAt,
        new Date("2026-12-25T11:00:00.000Z"),
      ),
    ).toBe(false);
    expect(maskInvitationEmail("owner@example.test")).toBe("o***@example.test");
    expect(maskInvitationEmail("invalid")).toBe("***");
  });
});
