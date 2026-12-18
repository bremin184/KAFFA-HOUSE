---
document_id: ARC-008
title: Security Architecture
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-18
---

# Security Architecture

Threats: cross-tenant leak, IDOR, privilege escalation, session theft, QR forgery/replay, duplicate award/redemption, referral abuse, unsafe uploads, injection/XSS, CSRF, rate bypass and PII leakage. Controls: server authn/authz and trusted tenant context; Zod; safe rendering; CSRF defence; secure cookies; rate limits; short-lived opaque signed QR; idempotency/DB constraints; upload sniff/size/decode; least privilege; secrets manager; append-only audit; redact tokens/PII.

## Tenant roles and authorization (TASK-016 proposal)

The server derives the tenant from the verified hostname, identity from the validated session, and current role/active state from the tenant membership row. It checks a stable permission ID on every protected route/service operation. Role and tenant values from request bodies, query parameters, headers or client state are never authoritative. Missing/unknown permission, inactive membership, tenant mismatch, or authorization lookup failure denies access.

The owner-approved restricted role matrix is defined in SPEC-012. Owner is the only role allowed to manage invitations and memberships. Manager may read the business dashboard and aggregate analytics; manage menu, loyalty rules and campaigns; perform visit verification and reward redemption; and use minimum customer service lookup with masked contact details. Staff may perform service-only customer lookup, visit verification and reward redemption, without contact or consent data. Customers access their own account only. Owner alone may read unmasked email/phone for one tenant-scoped customer membership under `customer.contact.read`; this grants no address, consent history, global identity enumeration, bulk export or unrelated customer data. Manual loyalty adjustments, staff invitations/removal, membership activation/deactivation, role changes and security settings are also Owner-only; ownership transfer remains Owner-only but disabled pending AMB-014 and a separately approved flow. Managers receive no unmasked contact access, and customer exports remain denied for every role. Every unlisted action is denied by default.

Membership deactivation and role change must revoke all current tenant sessions atomically with the membership update. Reactivation requires a new login; old sessions do not return. Keep authorization role lookup live on each request in addition to session validity. AMB-014 gates production Owner provisioning, whether multiple Owners are allowed, and ownership transfer only; it does not block independent RBAC or Manager/Staff authorization and membership lifecycle implementation. Until resolved, do not create/remove Owner memberships or enable transfer.

## Invitation and audit controls (implementation in progress; see SPEC-017)

The invitation branch implements Owner-only Manager/Staff issue, resend, revoke and list operations; tenant/email binding; 256-bit CSPRNG tokens stored only as SHA-256 digests; seven-day expiry; single-use transactional acceptance; and append-only lifecycle audit. Wrong-tenant, expired, revoked, used, mismatched-email and existing-membership outcomes are non-enumerating. Existing global email/password identities must re-authenticate; acceptance creates no identity or password. The production path and provider selection remain disabled under AMB-013; runtime delivery fails closed and test delivery uses an injected in-memory adapter. AMB-011 gates new-user enrollment only. AMB-012 gates retention/deletion/cleanup, not append-only audit capture. AMB-014 gates production Owner provisioning, Owner membership creation/removal, multiple-owner policy and transfer. See the per-activity readiness gates in SPEC-017.

Invitation and membership lifecycle events are appended in the same transaction as state changes. Database policy prevents update/delete; corrections add events. Audit excludes raw tokens, token digests, passwords, sessions, CSRF secrets and unnecessary customer/invitee contact data. Retention remains unapproved. Marketing consent disclosure remains pending owner/privacy approval and is not implied by staff authorization.

QR binds purpose, tenant and expiry; staff confirmation is mandatory. Incident response and notification process must exist before production. These controls are architecture requirements, not evidence of implementation or a completed security review.
