---
document_id: EXE-004
title: Task Backlog
version: 0.1.0
status: approved
owner: project-owner
last_reviewed: 2026-12-18
---

# Executable Task Backlog

TASK-001..006 are closed by the owner-approved DEC-001..013 register dated 2026-12-16. TASK-000 performs the first foundation slice. Statuses below reflect this authorization. Each Ready task must have objective, scope/exclusions, requirement IDs, dependencies, domains/files, data/API impact, tests, security, acceptance and exact verification commands.

## M0

- **TASK-001 P0 Closed:** Scope/actors/exclusions accepted by TASK-000 owner-approved register. Refs BR-001..005, FR-001..020.
- **TASK-002 P0 Closed:** Identity, OTP, tenant identity, consent, retention and deletion decisions recorded in DEC-001/002/007/013.
- **TASK-003 P0 Closed:** Tenant/domain/shared DB/composite FK decisions recorded in DEC-003 and ADR-011; RLS evaluation deferred.
- **TASK-004 P0 Closed:** Visit, points, stamps, tiers and business-day policy recorded in DEC-004/005.
- **TASK-005 P0 Closed:** QR signing/replay/rotation/manual fallback/offline policy recorded in DEC-006.
- **TASK-006 P0 Closed:** TASK-000 traceability and decision register supersede M0 review gate; remaining traceability repair is TASK-000 step 4.

## M1 Foundation

- **TASK-007 P1 Partly absorbed by TASK-000:** Bootstrap Next.js/TypeScript/Tailwind, Node 22, scripts, env, lockfile and health route. Refs NFR-006/ARC-001. Remaining scope is M1 refinements. Files: package/config/src/app/api/health. Tests: format, lint, typecheck, unit, build. Commands: `npm run verify`; `npm run test:integration`; `npm run test:e2e`.
- **TASK-008 P1 Planned:** Tokens, Tailwind mapping, typography and accessible primitives. Refs UX-001..007 and `docs/02-design/DESIGN_SYSTEM.md`, `COMPONENT_GUIDELINES.md`. Depends 007. Files: `src/app/globals.css`, Tailwind config, `src/shared/ui/`. Tests: unit/a11y/visual checks. Commands: `npm run lint`; `npm run test:e2e`.
- **TASK-009 P1 Complete:** Prisma validation/generation, migration status/deploy commands, safe isolated test DB reset/preflight, and clean-PostgreSQL CI workflow are implemented. No product-domain tables or fake migrations were added. Merged in PR #4 (`dd2be4c`). Refs `SPEC-002`, ARC-002, DEC-002/008/011.
- **TASK-010 P1 Planned:** Structured logs, correlation, safe errors and health. Refs NFR-004/007. Depends 007. Files: `src/shared/logging/`, `src/app/api/health/`. Tests: unit and HTTP smoke. Commands: `npm test`; `npm run build`; `curl http://localhost:3000/api/health`.
- **TASK-011 P0 Partly absorbed by TASK-000:** Vitest/Playwright/scripts/GitHub Actions. Refs `docs/06-quality/TESTING_STRATEGY.md`, `QUALITY_GATES.md`. Depends 007. Remaining scope: required CI checks and E2E coverage. Files: `tests/`, `.github/workflows/`. Tests: unit, integration, E2E, workflow builds. Commands: `npm run verify`; `npm run test:e2e`; `docker build --target runner -t kaffa-house:ci .`.

## M2 Tenant and identity

- **TASK-012 P0 Complete:** Persisted `Tenant` and `TenantDomain`, seeded the fictional demo tenant with configured hostnames, and added exact hostname lookup with a generic unknown-host 404 result. Only tenant/domain tables are introduced; no public enumeration or request-context middleware. Refs FR-017, `SPEC-002`, `SPEC-005`, DEC-003/011. Depends 009 and closed TASK-003. Files: `prisma/`, `src/modules/tenancy/`, seed code. PR #6 merged to `develop` at `e1028c53e608013cea227370b2a24a3cc4e82535`. Verification: migration deploy/dev drift, seed, 29 unit tests, 3 integration tests, full `npm run verify`, and Playwright health smoke test passed locally; GitHub `verify`, `docker-build`, `audit`, and `dependency-review` passed.
- **TASK-013 P0 Complete:** Resolve tenant context from the incoming `Host` header through the persisted `TenantDomain` lookup. Expose a typed server-only context; recognized hosts continue, unknown/malformed hosts return generic 404, database errors fail closed, and platform health remains tenant-independent. Caller tenant IDs and forwarded-host headers are ignored. Refs NFR-005/FR-017/ARC-002/ARC-008. Depends 012. Files: `src/modules/tenancy/`, page request boundary, tests and CI. Tests cover concurrent two-tenant contexts, invalid/untrusted input, HTTP behavior, and health. Local full verify and all 5 Playwright tests pass. GitHub `verify`, `docker-build`, `audit`, `dependency-review`, and `e2e` passed. PR #8 merged to `develop` at `958723517391d6bb52160a38c9ac77fb119b42ae`.
- **TASK-014 P0 Complete:** Implemented DEC-001 identity verification and secure sessions. Refs FR-004/NFR-005/`SPEC-004`/ARC-008. Added global users/identities, tenant memberships, hashed DB sessions, OTP challenge and rate-limit tables, password and OTP flows, provider adapters, CSRF, logout and revocation. Registration, linking, profiles, roles, invitations and product APIs remain excluded. Duplicate identity prevention is enforced; account linking awaits owner policy. Local unit (41), integration (6), E2E (15), lint, typecheck, Prisma, build and audit passed; GitHub CI/security checks passed. PR #10 merged into `develop` at `cde9a90d84edb3ccbd8bc9aae94f39aeb4bd0dc2`.
- **TASK-015 P1 Complete — merged in PR #12:** Tenant-scoped customer profile, membership, consent and settings. Refs FR-005/FR-017/NFR-011/`SPEC-002`/`SPEC-004`. Depends 014. Adds active-customer authorization, ownership and tenant isolation, serialized consent updates, append-only consent history, and account/profile/settings routes. Marketing disclosure remains pending owner/privacy approval; anonymisation remains gated on approved field/retention policy. Tests: TEST-005/053/056–066. Local unit/integration/E2E, Prisma migration/schema checks and lint/typecheck passed. GitHub verify, docker-build, e2e, audit and dependency-review passed. Squash merge `e55ccac3ea2438043f87aaa599f10674b5a74545`.
- **TASK-016 P0 Specification resolution complete; implementation in progress by independently ready slice:** Owner/Manager/Staff RBAC, invitation and fictional staff demo seed flows. Owner decisions DEC-014..016 are recorded; SPEC-012, SPEC-017, SPEC-002, SPEC-003, ARC-007/008, QA-003/006/007 and OPS-004 define the approved contracts. Specification resolution merged via PR #14 at `2559faa4f04f8dd22c882b7ef25d500d032fe838`; documentation closeout merged via PR #15 at `ed1407c5ee2ba6087b799dbcf7a8b714f81fb1d4`. Depends 013/014/015. Readiness gates: AMB-011 blocks new-user enrollment only; AMB-012 blocks retention periods, deletion/anonymization and cleanup behavior only; AMB-013 blocks production invitation delivery/operations only; AMB-014 blocks production Owner provisioning, Owner membership creation/removal, multiple-Owner policy and ownership transfer only. None blocks independent deny-by-default RBAC, Manager/Staff authorization, or membership/session lifecycle enforcement by an existing authorized Owner. Owner membership and transfer operations remain disabled until AMB-014 closes. Marketing disclosure remains pending owner/privacy approval. RBAC/membership is implemented in PR #16 at `78ca9ff019c828c6362a024683d91c88be746528`. The invitation lifecycle implementation is underway on `feat/TASK-016-staff-invitations`: tenant-bound invitations, existing-identity acceptance, session creation, audit and focused tests. New-user enrollment remains gated by AMB-011; production invitation delivery/operations by AMB-013; retention/deletion/anonymization/cleanup by AMB-012; and Owner provisioning/lifecycle/multiple-owner/transfer by AMB-014. The fictional staff demo seed remains unimplemented. Data/API: tenant-scoped role membership, invitations, immutable audit and owner-only staff lifecycle. Security: explicit permission IDs, deny by default, session revocation, token hashing and audit. Tests: TEST-002/020/053/067..087 plus invitation unit, PostgreSQL integration and Playwright HTTP coverage. Commands: `npm run db:test:reset`; `npm run db:migrate:deploy`; `npm run db:migrate:status`; `npm run db:validate`; `npm run db:generate`; `npm run test:integration`; `npm run verify`; `npm run test:e2e`. The original documentation closeout did not include application code, migrations, seed implementation or runtime API behavior.

Recommended implementation order after approval: (1) tenant-scoped role model, permission enforcement, membership lifecycle/session revocation and append-only audit; (2) invitation persistence and concurrency-safe lifecycle, then approved account bootstrap and email adapter; (3) guarded idempotent fictional staff seed; (4) adversarial integration/HTTP/E2E coverage and security review. Keep each stage independently reviewable and do not enable production invitations before delivery prerequisites are satisfied.

Implementation update: the RBAC/membership foundation is merged in PR #16 at `78ca9ff019c828c6362a024683d91c88be746528`. The invitation lifecycle is in progress on `feat/TASK-016-staff-invitations`, based on that `develop` commit. It implements Owner-only invitation management, tenant-bound hashed tokens, seven-day expiry, concurrency-safe resend/acceptance, existing-identity reuse, fail-closed delivery, non-enumerating HTTP behavior and append-only invitation audit. Invitation acceptance does not create identities. AMB-011 still gates new-user enrollment; AMB-013 gates production invitation operations/provider selection; AMB-014 gates production Owner provisioning/Owner lifecycle/multiple-owner policy/transfer; AMB-012 gates retention/deletion/anonymization/cleanup. No staff demo seed or marketing disclosure behavior is introduced. This update does not mark TASK-016 complete.

## M3 Public experience

- **TASK-017 P1 Planned:** Café profile, hours, contact, story and gallery data. Refs FR-002. Depends 012/013.
- **TASK-018 P1 Planned:** Structured menu domain, categories/items/options/prices/search/filter. Refs FR-003/`SPEC-006`. Depends 017.
- **TASK-019 P1 Planned:** Homepage, story, experience, rewards intro, gallery and visit-us pages. Refs UX-001/002/006, design docs `VISUAL_DIRECTION.md` and `DESIGN_SYSTEM.md`. Depends 008/017.
- **TASK-020 P1 Planned:** WhatsApp click-to-chat and contact. Refs FR-016/`SPEC-016`. Depends 017.

## M4 Customer

- **TASK-021 P1 Planned:** Customer shell/dashboard/overview. Refs FR-006/UX-003. Depends 015.
- **TASK-022 P1 Planned:** Loyalty/visit history, rewards, offers and profile views. Refs FR-006/011. Depends 021 and M5 contracts.
- **TASK-023 P1 Planned:** Short-lived QR credential interface. Refs FR-007/`SPEC-008`. Depends 005/014/015.
- **TASK-024 P1 Planned:** Referral code/link and status UI. Refs FR-010. Depends referral contract.

## M5 Loyalty engine

- **TASK-025 P0 Planned:** Versioned programme/rules. Refs FR-009/`SPEC-007`. Depends 004/015.
- **TASK-026 P0 Planned:** Append-only points/stamps ledger, projection/reconciliation/reversals. Refs NFR-004/009/`SPEC-002`/`SPEC-007`. Depends 025.
- **TASK-027 P0 Planned:** Atomic visit/spend/stamp/points/idempotency. Refs FR-007..009/`SPEC-008`. Depends 005/013/016/026.
- **TASK-028 P1 Planned:** Milestones and membership tiers. Refs FR-011. Depends 027.
- **TASK-029 P1 Planned:** Referral attribution, abuse controls and qualification. Refs FR-010/`SPEC-009`. Depends 015/027.
- **TASK-030 P0 Planned:** Reward issuance, redemption, expiry and cancellation. Refs FR-011/`SPEC-010`. Depends 026–029.
- **TASK-031 P2 Planned:** Campaign lifecycle, surprise rewards and controlled issuance. Refs FR-012/`SPEC-011`. Depends 025/030.

## M6 Business operations

- **TASK-032 P1 Planned:** Staff QR scanner, camera states and manual lookup. Refs FR-007/008. Depends 023/016.
- **TASK-033 P0 Planned:** Staff visit and reward redemption workflows. Refs FR-008/011. Depends 027/030/032.
- **TASK-034 P1 Planned:** Owner/manager dashboard and customer management. Refs FR-014/015. Depends 015/016.
- **TASK-035 P1 Planned:** Business menu, loyalty and reward administration. Refs FR-013/012. Depends 018/025/030.
- **TASK-036 P2 Planned:** Campaign/referral/staff management. Refs FR-010/012/014. Depends 029/031/016.
- **TASK-037 P1 Planned:** Analytics metrics/dashboard. Refs FR-015/`SPEC-013`. Depends 027/030/029/031.

## M7 Hardening

- **TASK-038 P0 Planned:** Security/tenant isolation review. Refs NFR-005/FR-017/ARC-008. Depends M2–M6. Exit: no unresolved critical/high findings.
- **TASK-039 P1 Planned:** Accessibility, responsive and performance audit. Refs NFR-001..003. Depends M3–M6.
- **TASK-040 P1 Planned:** Backup, monitoring and restore drill. Refs NFR-004/007/009 and `docs/07-operations/BACKUP_AND_RECOVERY.md`. Depends provider decision.

## M8 Release

- **TASK-041 P1 Planned:** Deterministic demo data/accounts/reset. Refs FR-019. Depends M2–M6.
- **TASK-042 P0 Planned:** Deploy, smoke tests, guides and acceptance report. Depends 038–041. Exit: full deployed customer/staff/owner journeys.

Split any task too large for one independently verifiable PR. Maintain requirement-to-test traceability.
