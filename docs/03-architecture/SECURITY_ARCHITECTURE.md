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

The owner-approved restricted role matrix is defined in SPEC-012. Owner is the only role allowed to manage invitations and memberships. Manager's allow-list is limited to business dashboard, menu management, aggregate analytics and minimum customer service summary. Staff may read that minimum service summary and perform visit verification, spend confirmation and reward redemption. Customers access their own account only. Unlisted access, customer record export, unrestricted customer PII, security settings and ownership transfer are denied. Campaign/loyalty administration needs a later explicit permission mapping.

Membership deactivation and role change must revoke all current tenant sessions atomically with the membership update. Reactivation requires a new login; old sessions do not return. Keep authorization role lookup live on each request in addition to session validity.

## Invitation and audit controls (proposed; see SPEC-017)

Owner-only Manager/Staff invitations bind tenant, normalized email and fixed role. Tokens have at least 256 bits of CSPRNG entropy, persist only as one-way digests, expire after the owner-approved seven days, and are consumed once under a row lock/transaction. Wrong-tenant, expired, revoked, used and mismatched-email outcomes are indistinguishable. Concurrent acceptance yields one membership at most. Provider failure is fail-closed; production invitations remain disabled until the delivery path and account bootstrap gates are approved.

Invitation and membership lifecycle events are appended in the same transaction as state changes. Database policy prevents update/delete; corrections add events. Audit excludes raw tokens, token digests, passwords, sessions, CSRF secrets and unnecessary customer/invitee contact data. Retention remains unapproved. Marketing consent disclosure remains pending owner/privacy approval and is not implied by staff authorization.

QR binds purpose, tenant and expiry; staff confirmation is mandatory. Incident response and notification process must exist before production. These controls are architecture requirements, not evidence of implementation or a completed security review.
