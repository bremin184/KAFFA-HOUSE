export const MEMBERSHIP_ROLES = [
  "CUSTOMER",
  "OWNER",
  "MANAGER",
  "STAFF",
] as const;

export type MembershipRole = (typeof MEMBERSHIP_ROLES)[number];

export const PERMISSION_IDS = [
  "business.dashboard.read",
  "menu.read",
  "menu.manage",
  "loyalty.rules.manage",
  "campaigns.manage",
  "analytics.aggregate.read",
  "customer.service_summary.read",
  "customer.contact.read",
  "customer.contact.masked.read",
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
  "ownership.transfer",
  "customer.account.read_self",
  "customer.profile.update_self",
  "customer.consent.update_self",
] as const;

export type PermissionId = (typeof PERMISSION_IDS)[number];

const ROLE_PERMISSIONS: Readonly<
  Record<MembershipRole, readonly PermissionId[]>
> = {
  OWNER: [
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
  ],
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

const KNOWN_PERMISSIONS: ReadonlySet<string> = new Set(PERMISSION_IDS);

export function isMembershipRole(value: unknown): value is MembershipRole {
  return (
    typeof value === "string" && MEMBERSHIP_ROLES.some((role) => role === value)
  );
}

export function hasPermission(
  role: MembershipRole,
  permission: string,
): boolean {
  if (!isMembershipRole(role)) return false;
  if (!KNOWN_PERMISSIONS.has(permission)) return false;
  // Ownership transfer remains disabled until AMB-014 and its flow are approved.
  if (permission === "ownership.transfer") return false;
  return ROLE_PERMISSIONS[role].includes(permission as PermissionId);
}
