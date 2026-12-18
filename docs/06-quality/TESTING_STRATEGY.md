---
document_id: QA-001
title: Testing Strategy
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-16
---

# Testing Strategy

Unit tests for pure rules/calculations: points rounding/caps, stamps, milestones, tiers, referral, reward state/expiry/reversal, analytics, phone normalization and QR claims. Integration tests against real test PostgreSQL: registration, tenant resolution, scoped repositories, visit+ledger atomicity, idempotency/concurrency, referral, reward redemption, campaign and audit. Playwright E2E: visitor browse/menu/contact; customer register/loyalty/referral; staff scan/visit/redeem; owner menu/rules/campaign/analytics; two-tenant adversarial tests.

Use deterministic fixtures and isolated DB; no production customer data. Inject clock for expiry/timezone. Current scripts include `format:check`, `lint`, `typecheck`, `db:validate`, `db:generate`, `test`, `test:integration`, `test:e2e`, and `build`. Integration tests must validate the connection URL targets the local `kaffa_test` database on port 5433 before connecting. The `db:test:reset` script may remove only the Compose `db_test` service after validating its local Docker endpoint, tmpfs configuration, and Compose ownership. It must never remove the development service or its volume. Tenant routing tests cover persisted host mapping, unknown/malformed host 404s, untrusted tenant/forwarded-host headers, two-tenant concurrent context isolation, generic database failure, and the platform health bypass. HTTP tests exercise the Next.js request boundary, not just the resolver helper. Run relevant checks during task, before commit, PR, merge, milestone and release. Never weaken tests to pass CI.

TASK-014 identity tests include Argon2id/password policy and phone/token helpers as unit tests; global identity uniqueness and composite membership/session referential integrity against PostgreSQL; and Playwright HTTP tests for generic password denial, OTP purpose/expiry/attempt/cooldown/replay behavior, concurrent verification/request races, tenant-bound sessions, CSRF, logout and platform/tenant routing. OTP test data is fictional and the console adapter is enabled only in non-production runs. The CI E2E job sets explicit test-only session/provider settings and uses its isolated PostgreSQL service.

TASK-015 tests verify composite membership foreign keys for profiles and consent, the consent event append-only database trigger, serialized competing updates, monotonic stream ordering, transaction rollback on insertion failure, the API's strict profile/settings payloads, active-customer session enforcement, tenant ID spoof resistance, customer/staff ownership boundaries, CSRF, and versioned timestamped consent grant/withdrawal history. Playwright drives HTTP requests through real hostname resolution and test-session cookies; PostgreSQL tests use only the isolated `kaffa_test` service. Membership deactivation blocks a previously authenticated session; reactivation re-enables it according to TASK-014 session behavior without restoring withdrawn consent.

TASK-016 invitation coverage includes unit tests for token entropy/digest/masking/expiry boundaries; PostgreSQL integration tests for hash-only persistence, tenant/email uniqueness, resend/revoke/expiry, delivery failure, duplicate identities, existing-user reuse, role binding, concurrent acceptance, audit immutability and cross-tenant attempts; and Playwright HTTP coverage for Owner-only operations, strict payloads, fail-closed delivery, masked listing, generic acceptance errors, session creation and replay rejection. Test delivery is injected and in-memory; production delivery is not configured. Run against only the guarded local `kaffa_test` database. First-use enrollment and production delivery tests remain gated by AMB-011 and AMB-013.
