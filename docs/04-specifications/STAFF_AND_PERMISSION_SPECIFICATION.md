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

The Owner-approved TASK-016 decisions are recorded as DEC-014..016. The permission identifiers and role allow-list below define the restricted operational matrix approved by the owner. The authorization contract remains proposed pending implementation review. Readiness is activity-specific: AMB-011 gates new-user enrollment only; AMB-012 gates retention/deletion/cleanup policy; AMB-013 gates production email delivery and invitation operations; AMB-014 gates production Owner provisioning, multiple-Owner policy and ownership transfer. These decisions do not block independent deny-by-default RBAC, Manager/Staff authorization, or membership/session enforcement. Owner-role assignment and ownership operations stay disabled until AMB-014 is resolved.

Every request MUST authenticate a session and resolve tenant context from the trusted hostname. The server loads the current tenant membership and role for every authorization decision. A client-supplied role, tenant ID, actor ID or permission list MUST be rejected or ignored. Permission checks are server-side at each route/service boundary and deny by default. UI visibility is not authorization.

## Roles and permissions

Permission IDs are stable identifiers. Only the explicitly allowed cells grant access; all omitted combinations are denied.

| Permission ID                   |              Owner | Manager | Staff | Customer |
| ------------------------------- | -----------------: | ------: | ----: | -------: |
| `business.dashboard.read`       |                Yes |     Yes |    No |       No |
| `menu.read`                     |                Yes |     Yes |    No |       No |
| `menu.manage`                   |                Yes |     Yes |    No |       No |
| `loyalty.rules.manage`          |                Yes |     Yes |    No |       No |
| `campaigns.manage`              |                Yes |     Yes |    No |       No |
| `analytics.aggregate.read`      |                Yes |     Yes |    No |       No |
| `customer.service_summary.read` |                Yes |     Yes |   Yes |       No |
| `customer.contact.read`         |                Yes |      No |    No |       No |
| `customer.contact.masked.read`  |                 No |     Yes |    No |       No |
| `visit.verify`                  |                Yes |     Yes |   Yes |       No |
| `visit.spend.confirm`           |                Yes |     Yes |   Yes |       No |
| `reward.redemption.create`      |                Yes |     Yes |   Yes |       No |
| `loyalty.adjustment.create`     |                Yes |      No |    No |       No |
| `staff.invitation.manage`       |                Yes |      No |    No |       No |
| `membership.read`               |                Yes |      No |    No |       No |
| `membership.activate`           |                Yes |      No |    No |       No |
| `membership.deactivate`         |                Yes |      No |    No |       No |
| `membership.role.assign`        |                Yes |      No |    No |       No |
| `security.settings.manage`      |                Yes |      No |    No |       No |
| `ownership.transfer`            | Yes (AMB-014 gate) |      No |    No |       No |
| `customer.account.read_self`    |                 No |      No |    No |      Yes |
| `customer.profile.update_self`  |                 No |      No |    No |      Yes |
| `customer.consent.update_self`  |                 No |      No |    No |      Yes |

Managers may manage the menu, loyalty rules and campaigns, read aggregate analytics, perform visit verification and reward redemption, and use limited customer-service lookup with masked contact details. Owner-only actions include unmasked contact access through `customer.contact.read`, manual loyalty adjustments, staff invitations/removal, membership activation/deactivation, role changes, security settings and ownership transfer. Managers cannot access unmasked customer contacts, consent history, unrestricted customer PII or customer exports. Staff may use service-only customer lookup and perform visit verification and reward redemption; Staff has no contact or consent access and no configuration, analytics, membership administration or export permissions. Customers have only their own account/profile/consent operations. All permissions not listed as allowed are denied.

`customer.service_summary.read` returns only the minimum information needed for an in-person service interaction. The field boundary is:

| Customer field                                                     | Owner                                     | Manager                             | Staff                               | Rule                                                     |
| ------------------------------------------------------------------ | ----------------------------------------- | ----------------------------------- | ----------------------------------- | -------------------------------------------------------- |
| Tenant-local display name, if present                              | Visible only in the service summary       | Visible only in the service summary | Visible only in the service summary | Unmasked; never an unrestricted list                     |
| Opaque tenant membership reference                                 | Visible only in the service summary       | Visible only in the service summary | Visible only in the service summary | Tenant-scoped; not a global user ID                      |
| Active/inactive eligibility                                        | Visible                                   | Visible                             | Visible                             | No explanation or history exposed                        |
| Email and phone contact data                                       | Unmasked for a tenant member              | Masked, service-context only        | Denied                              | Owner: record-specific read only; no bulk export         |
| Address or other contact data                                      | Denied                                    | Denied                              | Denied                              | Not collected in current schema; no read or export       |
| Marketing preferences and consent history                          | Not granted by TASK-016                   | Denied                              | Denied                              | No access; marketing disclosure remains pending approval |
| Authentication identifiers, password hashes, recovery/session data | Denied                                    | Denied                              | Denied                              | Never returned to any business role                      |
| Export of customer records                                         | Denied absent a later approved permission | Denied                              | Denied                              | No bulk export in TASK-016                               |

No business role may edit customer profile/contact/consent fields under TASK-016. The Owner may read the unmasked email and phone attached to a specific customer membership in the current tenant using `customer.contact.read`; access is tenant-scoped and record-specific, read-only, and does not reveal global identity identifiers or contacts linked only to another tenant. This does not grant bulk export, unrestricted cross-customer search, address access, consent history or unrelated customer data. The current schema does not collect a customer address; this permission does not add one. Staff/Manager lookup is limited to an exact service interaction initiated by a customer-presented QR or verified contact; unrestricted browsing/listing is denied. Manager contact access requires `customer.contact.masked.read` and is limited to minimally masked email/phone needed to disambiguate that verified service interaction; there is no reveal/unmask path. Staff never receives contact values. Until the owning QR/manual lookup task defines proof and rate limits, lookup may be enforced only inside that validated domain use case; do not expose a generic customer search route. Manager loyalty-rule and campaign permissions authorize configuration operations only; they do not grant manual customer balance adjustments or access to unlisted campaign audience/customer data.

Customers may read and update only their own TASK-015 account/profile/consent endpoints using the authenticated global user ID and trusted tenant membership. They cannot access staff records or another customer's account. Consent disclosure remains pending owner/privacy approval; consent permissions do not authorize messaging.

## Membership lifecycle

Membership roles are `CUSTOMER`, `OWNER`, `MANAGER`, `STAFF`; a global user has at most one membership row per tenant under the existing `(tenant_id,user_id)` primary key. TASK-016 proposes replacing `TenantMembership.type` with `role`; it is a logical proposal until a later migration task. Role changes and activation state may be written only by an active Owner. The `OWNER` role is not assignable through staff invitation or the ordinary role-change endpoint. Production Owner provisioning and whether multiple Owners are allowed require AMB-014; ordinary Manager/Staff authorization and membership lifecycle do not depend on that policy. The `ownership.transfer` permission is Owner-only but disabled until AMB-014 and a separately approved flow resolve whether transfer is supported and how it works. Until the multiple-Owner policy is decided, protect at least one active Owner and do not introduce any operation that creates or removes Owner memberships. There is no separate `SUSPENDED` status in this contract: suspension is represented by `active=false`, has the same immediate denial/session-revocation effect as deactivation, and ends only through an explicit Owner activation. There is no automatic expiry/reactivation.

Deactivation sets membership inactive and revokes every unrevoked tenant-bound session for that membership in the same transaction. Role changes also revoke those sessions in the same transaction so no session continues with stale privileges; the user must authenticate again and authorization reads the new role. Reactivation does not restore old sessions; it permits a fresh login. Existing customer consent history is not changed by role changes or reactivation. Any conversion between CUSTOMER and business roles needs explicit owner authorization and must not occur by invitation acceptance.

## Invitation and audit linkage

Only Owner can create, list, resend or revoke Manager/Staff invitations. Manager cannot invite. The full proposed lifecycle, token treatment, seven-day expiry, duplicate, acceptance, provider failure and audit contract is in SPEC-017. Invitations never grant membership until atomically accepted. Membership and role transitions append immutable audit events in the same database transaction.

## Denial and audit

Missing session, inactive membership, tenant mismatch, unknown permission, missing role mapping and authorization-service error all deny access. Protected mutations require the existing same-origin and CSRF checks when cookie sessions are used. Authentication and authorization failures return sanitized errors without identifying another tenant or membership. Audit sensitive administrative actions, but never log token/password/cookie/CSRF values or customer contact details. Audit event schema and append-only controls are specified in SPEC-002 and SPEC-017; retention is unapproved.
