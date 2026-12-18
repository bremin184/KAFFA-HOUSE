---
document_id: SPEC-012
title: Staff and Permission Specification
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-18
---

# Staff and Permission Specification

## Status and policy

The Owner-approved TASK-016 decisions are recorded as DEC-014..016. The permission identifiers and role allow-list below define the restricted operational matrix approved by the owner. The broader authorization architecture remains proposed; account enrollment, audit retention and production invitation delivery remain gated by AMB-011..013. This specification does not authorize routes or code before TASK-016 implementation is separately Ready.

Every request MUST authenticate a session and resolve tenant context from the trusted hostname. The server loads the current tenant membership and role for every authorization decision. A client-supplied role, tenant ID, actor ID or permission list MUST be rejected or ignored. Permission checks are server-side at each route/service boundary and deny by default. UI visibility is not authorization.

## Roles and permissions

Permission IDs are stable identifiers. Only the explicitly allowed cells grant access; all omitted combinations are denied.

| Permission ID                   |         Owner | Manager | Staff | Customer |
| ------------------------------- | ------------: | ------: | ----: | -------: |
| `business.dashboard.read`       |           Yes |     Yes |    No |       No |
| `menu.read`                     |           Yes |     Yes |    No |       No |
| `menu.manage`                   |           Yes |     Yes |    No |       No |
| `analytics.aggregate.read`      |           Yes |     Yes |    No |       No |
| `customer.service_summary.read` |           Yes |     Yes |   Yes |       No |
| `visit.verify`                  |           Yes |      No |   Yes |       No |
| `visit.spend.confirm`           |           Yes |      No |   Yes |       No |
| `reward.redemption.create`      |           Yes |      No |   Yes |       No |
| `staff.invitation.manage`       |           Yes |      No |    No |       No |
| `membership.read`               |           Yes |      No |    No |       No |
| `membership.activate`           |           Yes |      No |    No |       No |
| `membership.deactivate`         |           Yes |      No |    No |       No |
| `membership.role.assign`        |           Yes |      No |    No |       No |
| `security.settings.manage`      |           Yes |      No |    No |       No |
| `ownership.transfer`            | No (deferred) |      No |    No |       No |
| `customer.account.read_self`    |            No |      No |    No |      Yes |
| `customer.profile.update_self`  |            No |      No |    No |      Yes |
| `customer.consent.update_self`  |            No |      No |    No |      Yes |

`menu.manage` and read-only aggregate analytics are Manager operations consistent with SPEC-012. Campaigns, loyalty-program configuration, rule edits, role-specific exceptions and customer record administration are not granted by this matrix; their future tasks require explicit permission mapping. Manager cannot invite, activate/deactivate/remove staff, assign/change roles, read unrestricted customer PII, export customer records, manage security settings or transfer ownership. Staff has only customer service summary and service-operation permissions shown above; no menu/programme configuration, analytics, invitation, membership administration or export.

`customer.service_summary.read` returns only the minimum information needed for an in-person service interaction. The field boundary is:

| Customer field                                                     | Owner                                     | Manager                             | Staff                               | Rule                                                     |
| ------------------------------------------------------------------ | ----------------------------------------- | ----------------------------------- | ----------------------------------- | -------------------------------------------------------- |
| Tenant-local display name, if present                              | Visible only in the service summary       | Visible only in the service summary | Visible only in the service summary | Unmasked; never an unrestricted list                     |
| Opaque tenant membership reference                                 | Visible only in the service summary       | Visible only in the service summary | Visible only in the service summary | Tenant-scoped; not a global user ID                      |
| Active/inactive eligibility                                        | Visible                                   | Visible                             | Visible                             | No explanation or history exposed                        |
| Email, phone, address or other contact data                        | Not granted by TASK-016                   | Denied                              | Denied                              | No read, edit, export or search response                 |
| Marketing preferences and consent history                          | Not granted by TASK-016                   | Denied                              | Denied                              | No access; marketing disclosure remains pending approval |
| Authentication identifiers, password hashes, recovery/session data | Denied                                    | Denied                              | Denied                              | Never returned to any business role                      |
| Export of customer records                                         | Denied absent a later approved permission | Denied                              | Denied                              | No bulk export in TASK-016                               |

No business role may edit customer profile/contact/consent fields under TASK-016. Staff/Manager lookup is limited to an exact service interaction initiated by a customer-presented QR or verified contact; unrestricted browsing/listing is denied. Until the owning QR/manual lookup task defines proof and rate limits, the permission may be enforced only inside that validated domain use case; do not expose a generic customer search route.

Customers may read and update only their own TASK-015 account/profile/consent endpoints using the authenticated global user ID and trusted tenant membership. They cannot access staff records or another customer's account. Consent disclosure remains pending owner/privacy approval; consent permissions do not authorize messaging.

## Membership lifecycle

Membership roles are `CUSTOMER`, `OWNER`, `MANAGER`, `STAFF`; a global user has at most one membership row per tenant under the existing `(tenant_id,user_id)` primary key. TASK-016 proposes replacing `TenantMembership.type` with `role`; it is a logical proposal until a later migration task. Role changes and activation state may be written only by an active Owner. The `OWNER` role is not assignable through staff invitation or the ordinary role-change endpoint; initial Owner assignment is trusted provisioning only until AMB-014 is decided. Ownership transfer is excluded and denied for every role pending a separate approved task/decision. At least one active Owner MUST remain; the last active Owner cannot be deactivated or demoted. There is no separate `SUSPENDED` status in this contract: suspension is represented by `active=false`, has the same immediate denial/session-revocation effect as deactivation, and ends only through an explicit Owner activation. There is no automatic expiry/reactivation.

Deactivation sets membership inactive and revokes every unrevoked tenant-bound session for that membership in the same transaction. Role changes also revoke those sessions in the same transaction so no session continues with stale privileges; the user must authenticate again and authorization reads the new role. Reactivation does not restore old sessions; it permits a fresh login. Existing customer consent history is not changed by role changes or reactivation. Any conversion between CUSTOMER and business roles needs explicit owner authorization and must not occur by invitation acceptance.

## Invitation and audit linkage

Only Owner can create, list, resend or revoke Manager/Staff invitations. Manager cannot invite. The full proposed lifecycle, token treatment, seven-day expiry, duplicate, acceptance, provider failure and audit contract is in SPEC-017. Invitations never grant membership until atomically accepted. Membership and role transitions append immutable audit events in the same database transaction.

## Denial and audit

Missing session, inactive membership, tenant mismatch, unknown permission, missing role mapping and authorization-service error all deny access. Protected mutations require the existing same-origin and CSRF checks when cookie sessions are used. Authentication and authorization failures return sanitized errors without identifying another tenant or membership. Audit sensitive administrative actions, but never log token/password/cookie/CSRF values or customer contact details. Audit event schema and append-only controls are specified in SPEC-002 and SPEC-017; retention is unapproved.
