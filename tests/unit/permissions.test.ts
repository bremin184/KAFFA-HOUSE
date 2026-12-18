import { describe, expect, it } from "vitest";
import {
  hasPermission,
  isMembershipRole,
  PERMISSION_IDS,
  type MembershipRole,
} from "../../src/modules/identity/permissions";

describe("membership role permissions", () => {
  it("matches the approved role allow-lists", () => {
    const allowed: Record<MembershipRole, string[]> = {
      OWNER: PERMISSION_IDS.filter((permission) =>
        [
          "business.dashboard.read",
          "menu.read",
          "menu.manage",
          "loyalty.rules.manage",
          "campaigns.manage",
          "analytics.aggregate.read",
          "customer.service_summary.read",
          "customer.contact.read",
          "visit.verify",
          "visit.spend.confirm",
          "reward.redemption.create",
          "loyalty.adjustment.create",
          "staff.invitation.manage",
          "membership.read",
          "membership.activate",
          "membership.deactivate",
          "membership.role.assign",
          "security.settings.manage",
        ].includes(permission),
      ),
      MANAGER: [
        "business.dashboard.read",
        "menu.read",
        "menu.manage",
        "loyalty.rules.manage",
        "campaigns.manage",
        "analytics.aggregate.read",
        "customer.service_summary.read",
        "customer.contact.masked.read",
        "visit.verify",
        "visit.spend.confirm",
        "reward.redemption.create",
      ],
      STAFF: [
        "customer.service_summary.read",
        "visit.verify",
        "visit.spend.confirm",
        "reward.redemption.create",
      ],
      CUSTOMER: [
        "customer.account.read_self",
        "customer.profile.update_self",
        "customer.consent.update_self",
      ],
    };

    for (const role of Object.keys(allowed) as MembershipRole[]) {
      for (const permission of PERMISSION_IDS) {
        expect(hasPermission(role, permission)).toBe(
          allowed[role].includes(permission),
        );
      }
    }
  });

  it("fails closed for unknown roles and permissions, including gated transfer", () => {
    expect(isMembershipRole("ROOT")).toBe(false);
    expect(
      hasPermission("ROOT" as MembershipRole, "business.dashboard.read"),
    ).toBe(false);
    expect(hasPermission("MANAGER", "security.settings.manage")).toBe(false);
    expect(hasPermission("MANAGER", "customer.contact.read")).toBe(false);
    expect(hasPermission("MANAGER", "customer.export")).toBe(false);
    expect(hasPermission("STAFF", "customer.contact.masked.read")).toBe(false);
    expect(hasPermission("CUSTOMER", "membership.role.assign")).toBe(false);
    expect(hasPermission("OWNER", "ownership.transfer")).toBe(false);
  });
});
