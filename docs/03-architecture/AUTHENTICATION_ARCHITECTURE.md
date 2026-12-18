---
document_id: ARC-007
title: Authentication Architecture
version: 0.1.0
status: implemented-foundation
owner: project-owner
last_reviewed: 2026-12-18
---

# Authentication Architecture

TASK-014 establishes a limited identity-verification and session foundation. Global `User` and `AuthIdentity` records are distinct from tenant-scoped `TenantMembership`; a valid identity alone does not grant tenant access. Password authentication is available to eligible staff; demo customer email/password authentication is permitted only when `DEMO_MODE=true`. OTP verification authenticates an existing customer membership only. TASK-016 specifications propose owner-issued Manager/Staff invitations, first-use account establishment, tenant roles, authorization and membership lifecycle. These are not implemented or approved beyond DEC-014..016 and remain gated as described by SPEC-017. Registration outside invitation, account linking, password recovery, contact changes, anonymisation and retention policy still require their owning tasks or decisions.

Email identifiers are trimmed and lowercased. Phone numbers are validated and normalized to E.164 using Kenya as the default region for local-format input. Password hashes use Argon2id. Session and CSRF secrets are generated from a cryptographically secure random source; only a SHA-256 session-token hash and a keyed CSRF-token hash are stored. Sessions are tenant-bound, checked against an active membership, expire after 12 hours, and can be revoked. Authentication endpoints set an HttpOnly session cookie and a separate SameSite=Strict CSRF cookie; state-changing requests require a matching same-origin `Origin` and CSRF token where a session is used. Tokens are never returned in JSON or stored in browser local storage.

OTP challenges are tenant-, phone- and purpose-bound, short-lived, single-use, limited to five attempts, and subject to resend and database-backed rate limits. Challenge codes and phone identifiers are keyed-hashed. The console adapter is development/test-only and does not log codes. The Africa's Talking adapter is selected through explicit configuration; production configuration fails closed when credentials are absent or the sandbox account is selected. Provider failures return sanitized responses. Real customer PII must remain blocked pending DEC-013 privacy review.

Deactivating a membership or changing its role must revoke all tenant-bound sessions for that membership in the same transaction. Reactivation does not restore revoked sessions. Protected requests load current membership state and role; a valid identity/session alone is not authorization.

Authentication does not replace TASK-013 hostname-based tenant resolution and does not itself authorize business operations. Platform administrator identity remains a separate future concern. The invitation-token first-use account path, email delivery provider, failure behavior and retention are proposed in SPEC-017 and require the listed owner decisions before implementation. The existing development OTP console adapter is not a production invitation fallback.
