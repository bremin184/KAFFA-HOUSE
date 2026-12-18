---
document_id: SPEC-017
title: Staff Invitation Specification
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-18
---

# Staff Invitation Specification

## Status and scope

This is the TASK-016 contract for Owner-issued Manager and Staff invitations. The seven-day expiry, Owner-only invitation authority and Manager restrictions in DEC-014..016 are approved. The independently ready existing-identity lifecycle is being implemented on `feat/TASK-016-staff-invitations`; gates below continue to limit new-user enrollment, production delivery/operations, Owner provisioning and retention behavior. This does not authorize real customer PII or any behavior outside the approved slice.

Invitations grant one tenant membership to a global user. They do not create a tenant, resolve a tenant from request data, grant customer access, or permit a Manager to issue invitations. Only a verified hostname-resolved tenant context is authoritative.

## Requirements

| ID      | Requirement                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| INV-001 | An active Owner MUST be the authenticated actor for create, list, resend and revoke operations. Manager and Staff are denied by default.                                                                                                                                                                                                                                                                         |
| INV-002 | An invitation MUST bind an opaque invitation ID, tenant ID, normalized email, assigned role (MANAGER or STAFF), issuer user ID, issue time and expiry. CUSTOMER and OWNER are not invit-able roles under this contract.                                                                                                                                                                                          |
| INV-003 | An invitation expires exactly seven days after `issued_at`; acceptance requires `now < expires_at`. Expiry is enforced at acceptance independent of cleanup.                                                                                                                                                                                                                                                     |
| INV-004 | A raw token MUST be generated with a cryptographically secure random source, contain at least 256 bits of entropy, be delivered only through the configured invitation channel, and never be logged, returned in an administrative API response, or stored in plaintext. Persist a one-way SHA-256 token digest with a unique constraint; compare digests in constant time where application comparison is used. |
| INV-005 | Acceptance MUST validate the token digest, DELIVERED state, expiry, trusted tenant context, and exact normalized email identity in one transaction. A token is single-use. Tenant ID, role, inviter and target email are never accepted from the acceptance request body as authoritative values.                                                                                                                |
| INV-006 | Invitation operations MUST avoid revealing whether a normalized email already has a global identity or a membership in another tenant. Unknown, expired, revoked, consumed, wrong-tenant and mismatched-email tokens receive the same generic invalid-invitation response.                                                                                                                                       |
| INV-007 | Concurrent accept attempts MUST serialize on the invitation row; exactly one transaction may consume a pending invitation and create the membership. Losing attempts make no membership or audit mutation.                                                                                                                                                                                                       |
| INV-008 | No more than one unexpired active invitation (PENDING_DELIVERY or DELIVERED) may exist per tenant and normalized email. A uniqueness constraint MUST enforce the invariant under concurrent create/resend.                                                                                                                                                                                                       |
| INV-009 | Revocation applies only to a PENDING_DELIVERY or DELIVERED invitation and is Owner-only. A revoked token can never be accepted. Repeated revoke is idempotent and does not append duplicate lifecycle events.                                                                                                                                                                                                    |
| INV-010 | Resend invalidates the prior token before issuing a fresh token with a fresh seven-day expiry. The new token is single-use; old links remain invalid even if email delivery is delayed.                                                                                                                                                                                                                          |
| INV-011 | A failed or unavailable production email provider MUST fail closed: no usable pending invitation may be reported as successfully delivered. The response is sanitized; internal provider detail and token are never returned or logged.                                                                                                                                                                          |
| INV-012 | An existing global user is reused; no duplicate `User` or `AuthIdentity` is created. Acceptance creates only a tenant-scoped membership when that user has no membership for this tenant. Existing active or inactive membership is not silently converted or reactivated by accepting an invitation.                                                                                                            |
| INV-013 | Invitation lifecycle state changes and membership activation/role changes MUST append their corresponding tenant-scoped audit event in the same database transaction as the state change.                                                                                                                                                                                                                        |
| INV-014 | Create, resend and accept MUST be rate-limited by tenant and privacy-preserving keys; token attempts are keyed by token digest, never raw token. Rate-limit denial does not reveal email or identity existence.                                                                                                                                                                                                  |

## Proposed lifecycle

### Issue and duplicate handling

The Owner submits normalized email and `MANAGER` or `STAFF`. The server derives tenant, issuer, role allow-list and timestamps from trusted context and validated input. Email normalization matches `AuthIdentity`: trim and lowercase. Store no plaintext token. At most one active PENDING_DELIVERY or DELIVERED invitation for a tenant/email is allowed, regardless of role.

Before create or resend, lock the tenant/email key, materialize any logically expired active invitation as EXPIRED, append its expiry event once, and then enforce uniqueness. For a duplicate still-active invitation, create MUST NOT silently change its role or send a second token. Return a generic conflict (`INVITATION_PENDING`) to the Owner. The explicit resend operation is the only way to rotate the token; the Owner must supersede the old invitation and issue a new role-specific invitation if the intended role changes. No response distinguishes a new global user from one belonging to another tenant.

### Deliver and resend

Create and resend require a configured production email delivery port. The proposed behavior is synchronous provider submission after the invitation transaction commits. The initial row has `PENDING_DELIVERY`, which cannot be accepted. Provider success changes it to `DELIVERED`; provider failure or timeout changes it to terminal `DELIVERY_FAILED`, making its token unusable, and returns a generic retryable service error to the Owner. Any link delivered despite an ambiguous provider timeout remains unusable. Resend first marks the previous active invitation `SUPERSEDED` and issues a new `PENDING_DELIVERY` invitation; if delivery of the replacement fails, neither token is usable. Provider retries use an idempotency key derived from invitation ID and delivery attempt ID and MUST NOT revive a terminal invitation.

This synchronous delivery choice is provisional. An encrypted transactional outbox would require an approved secret/key-management and retention design because delivery needs access to the raw token. Do not persist the raw token in an ordinary outbox payload.

### Acceptance and global identity

The invitee opens the delivered link on the invitation tenant host. If a global email/password identity exists, the invitee must authenticate and the authenticated email identity must exactly match the bound normalized email. If no global identity exists, the proposed first-use path verifies possession of the invitation token and creates a global user plus Argon2id email/password identity in the same transaction as membership creation; the password is submitted over TLS and follows the existing authentication password policy. The token itself serves as the email possession proof and is never reused as a session credential. No identity is created if any later acceptance step fails.

Acceptance creates an active membership with the invitation's bound role. A global user with a membership already present in this tenant cannot use an invitation to elevate, change role or reactivate that membership. The Owner must use the separate membership administration operation; acceptance returns the same generic invalid-invitation result for all such conflicts. A global user existing only in another tenant can accept without linking or changing that other tenant's membership.

The pre-authenticated first-use account-creation path, password enrollment UX and its interaction with existing identity recovery are an owner approval gate (AMB-011). This gate affects only invitees without an existing global identity; it does not prevent authorization work or authenticated existing-user membership acceptance once delivery is approved. Until approved, implementation must not invent another registration or account-linking route.

### Expiry, revoke and retention

Logical expiry occurs at `expires_at` whether or not a status updater runs. Acceptance checks the timestamp in the locked transaction and accepts only `DELIVERED`. A maintenance/list operation may materialize `EXPIRED` with a compare-and-set and append one `invitation.expired` event; a unique invitation/event key prevents duplicates. Expired records retain only the email needed for lifecycle administration and audit linkage according to an owner-approved retention period. No retention period is approved here. Raw tokens are never retained. Retention, cleanup cadence and legal basis are AMB-012 and block production retention policy.

Accepted invitations are immutable historical records and cannot be revoked. The Owner may deactivate the resulting membership; access is then denied and active sessions revoked. An invitation is not a substitute for membership role changes.

Without a background scheduler, `expires_at` is the immediate acceptance authority. The first create/resend/list/accept operation that encounters an expired active invitation materializes EXPIRED and appends its single expiry event transactionally. A periodic sweeper is required for timely audit materialization of untouched expirations; its cadence and operational owner must be approved before production (AMB-012).

### Email delivery failure and privacy

Production delivery failure MUST NOT fall back to console logging, development adapters, public response details or raw-token persistence. Development/test uses an injected in-memory delivery adapter for tests or a private local mail sink; neither writes token-bearing links to logs, API responses or shared CI output. Production startup/config validation MUST fail closed when the provider is absent. Whether invitation email copy, sender identity and retry window require further product/privacy approval remains open under AMB-013. Marketing disclosure approval remains separate and pending; invitation delivery is not marketing consent.

## State transitions

```text
PENDING_DELIVERY -> DELIVERED | REVOKED | EXPIRED | DELIVERY_FAILED | SUPERSEDED
DELIVERED -> REVOKED | EXPIRED | ACCEPTED | SUPERSEDED
SUPERSEDED is terminal; the replacement is a new invitation ID.
```

`DELIVERED` is an observed provider-accepted state, not a guarantee that a human received or read the email. Provider uncertainty is treated as `DELIVERY_FAILED`. Terminal states cannot return to an active state.

## Audit events

Append-only event types: `invitation.created`, `invitation.delivered`, `invitation.delivery_failed`, `invitation.resent` (links old and new opaque invitation IDs), `invitation.revoked`, `invitation.expired`, `invitation.accepted`, `membership.activated`, `membership.deactivated`, and `membership.role_changed`.

Each event records a UUID, tenant ID, event type, UTC occurrence time, actor user ID or explicit system actor, opaque invitation ID and/or target tenant membership `(tenant_id,user_id)`, request/correlation ID, previous role and new role when role changes, previous/new active state when membership state changes, and a minimized structured status transition. The inviter/actor is the authenticated user ID captured from the session, not request data. The target membership is tenant-qualified; invite events without an accepted user target the opaque invitation ID. Do not record raw token, token digest, password, session/CSRF secret, OTP code, full invitee email or unrestricted customer data in audit payloads. Event insert and transition share a transaction. Database permissions/triggers MUST prevent UPDATE/DELETE; corrections are additional events. Audit retention and export policy remain unapproved (AMB-012).

## Owner approval gates

- AMB-011: approve or reject invitation-token-based first-use account creation and password enrollment for new global users.
- AMB-012: approve invitation and security-audit retention periods, cleanup schedule, and any lawful basis/handling for invitee email. No real customer PII is authorized by this document.
- AMB-013: approve production invitation delivery semantics and operations (provider, sender identity, timeout/retry policy and email copy). Until then, production invitations remain disabled; provider failures fail closed as above.

### Readiness gates

TASK-016 implementation work may proceed by independent slice; an unresolved gate blocks only its dependent behavior:

- **AMB-011 — new-user enrollment:** blocks invitation acceptance that creates a new global identity and password enrollment. It does not block RBAC, Manager/Staff authorization, membership activation/deactivation/role changes for existing members, or existing-identity invite acceptance.
- **AMB-012 — retention/deletion/cleanup:** blocks setting retention periods, deleting or anonymizing invitation/audit data, and production cleanup/sweeper behavior. It does not block append-only audit capture or timestamp-based expiry enforcement; no retention behavior may be assumed.
- **AMB-013 — production delivery:** blocks enabling production invitation creation/resend/acceptance and selecting provider, sender, message, timeout/retry and monitoring behavior. It does not block provider-independent authorization or test-only injected delivery behavior. Production fail-closed behavior remains mandatory.
- **AMB-014 — Owner lifecycle:** blocks production Owner provisioning, Owner membership creation/removal, decisions about allowing multiple Owners, and ownership transfer. It does not block independent RBAC, Manager/Staff authorization, or membership lifecycle controlled by the currently authorized active Owner. Ownership transfer remains disabled until separately designed and approved.

The seven-day expiry (DEC-014), restricted Manager permissions (DEC-015) and Owner-only staff invitations (DEC-016) remain approved and are not reopened by these gates. See also AMB-011..014, SPEC-012 and TASK-016 backlog. The proposal's status must still receive normal review before any implementation slice is marked Ready.

## Threat and abuse cases

| Threat                                                  | Required control                                                                                                                               |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Token guessing, theft or replay                         | 256-bit random token, one-way digest at rest, short seven-day expiry, single-use transactional consume, rate limit, no token in logs/responses |
| Cross-tenant invitation use                             | Bind tenant ID in row; require trusted host tenant match; composite tenant foreign keys; generic invalid response                              |
| Email/account enumeration                               | Same generic response across identity/membership states; no public invite lookup; masked owner list fields                                     |
| Privilege escalation through role/body/header tampering | Server derives tenant, actor and role from trusted context; role allow-list is MANAGER/STAFF; OWNER/CUSTOMER invitation rejected               |
| Concurrent accept/create/resend races                   | Lock invitation and tenant/email key; database uniqueness and conditional transition; state+membership+audit transaction                       |
| Email provider outage or uncertain delivery             | Fail closed, revoke unusable token, sanitized retry; never console fallback in production                                                      |
| Manager horizontal/vertical access                      | Per-request permission check, tenant scoping, field allow-list, no generic customer enumeration or export                                      |
| Unsafe demo seed target or credential reuse             | Require explicit demo mode, non-production and local/test target guards; no default credentials or real data                                   |
