---
document_id: SPEC-004
title: Authentication Specification
version: 0.1.0
status: implemented-foundation
owner: project-owner
last_reviewed: 2026-12-18
---

# Authentication Specification

## TASK-014 implemented endpoints

| Method and path                 | Purpose                                                                           | Result                                                                                                                                                               |
| ------------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/auth/password/login` | Authenticate an eligible staff identity, or a demo identity when `DEMO_MODE=true` | Generic 401 on credential or membership denial; 429 when rate limited; successful response sets session and CSRF cookies                                             |
| `POST /api/auth/otp/request`    | Request a customer-authentication code for a valid phone number                   | Generic accepted response for validly formed requests, with development-only code exposed only by the console adapter; 429 for rate limits; 503 for provider failure |
| `POST /api/auth/otp/verify`     | Verify a tenant- and purpose-bound challenge for an existing customer membership  | Successful response sets session and CSRF cookies; invalid, expired, replayed or exhausted challenge is denied generically                                           |
| `GET /api/auth/session`         | Check the current tenant-bound session                                            | Returns authenticated state without exposing the session token                                                                                                       |
| `POST /api/auth/logout`         | Revoke the current session                                                        | Requires trusted origin and CSRF proof; clears cookies                                                                                                               |

All mutation inputs are bounded JSON and validated. Tenant context comes from the trusted request hostname resolution. Client-supplied tenant identifiers are ignored. Responses are non-cacheable and unexpected database/provider failures do not expose internal details. Rate limiting is stored in PostgreSQL and keyed without storing raw phone/email identifiers.

Phone numbers are normalized to E.164 (default region `KE`). OTP challenges have the `CUSTOMER_AUTHENTICATION` purpose, five-minute expiry, five verification attempts and a 60-second resend cooldown. A challenge can be consumed once. The console provider is unavailable in production; the Africa's Talking adapter requires configured credentials and disallows its sandbox account in production. Session cookies are HttpOnly, SameSite=Lax, tenant-scoped by database validation, and expire after 12 hours. CSRF cookies are SameSite=Strict and paired with a request header. Secure deployments use Secure `__Host-` cookie names.

## Explicitly deferred

The TASK-014 implementation does not create users, identities, memberships, staff invitations or customer profiles. TASK-016 specifies (but does not implement) owner-issued Manager/Staff invitations, permission checks and membership lifecycle. Readiness gates are activity-specific: AMB-011 gates first-use enrollment for new identities; AMB-012 gates retention/deletion/cleanup; AMB-013 gates production invitation delivery; AMB-014 gates production Owner provisioning, multiple-Owner policy and ownership transfer. These do not block independent RBAC, Manager/Staff authorization or membership/session lifecycle. See SPEC-017. There is no general customer registration, account linking, recovery, contact change, platform administrator or deletion/anonymisation flow. DEC-013 privacy review remains required before real customer PII is introduced. Future lifecycle work must follow the applicable task and approved privacy policy.
