---
document_id: EXE-004
title: Task Backlog
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Executable Task Backlog
All tasks are Proposed/Planned at package creation. No task is Ready until M0 review and dependencies are satisfied. Each task must have objective, scope/exclusions, requirement IDs, dependencies, domains/files, data/API impact, tests, security, acceptance and exact verification commands.

## M0
- **TASK-001 P0 Proposed:** Owner review product scope, actors, three experiences and exclusions. Refs BR-001..005, FR-001..020. Exit: explicit confirmation.
- **TASK-002 P0 Proposed:** Resolve identity/OTP, global-vs-tenant identity, contact recovery, consent, retention/deletion. Refs AMB-001/002/006, SEC. Exit: approved decisions and provider comparison.
- **TASK-003 P0 Proposed:** Approve tenant/domain model, shared DB strategy, constraints/RLS evaluation. Refs AMB-003, SEC-001. Exit: threat model and tests approved.
- **TASK-004 P0 Proposed:** Approve visit frequency, points rounding/caps/expiry/reversal/stacking, tiers and referral rules. Refs AMB-004/010. Exit: versioned policy.
- **TASK-005 P0 Proposed:** Approve QR TTL, signing, replay, rotation, manual fallback and offline. Refs AMB-005/008. Exit: security-reviewed flow.
- **TASK-006 P0 Proposed:** Cross-document traceability/consistency and M0 validation. Depends 001–005. Exit: owner approves M0.

## M1 Foundation
- **TASK-007 P1 Planned:** Next.js/TS bootstrap, scripts, env, lockfile. Refs NFR-006/ARC-001. Depends M0. Verify clean install/dev/lint/typecheck/build.
- **TASK-008 P1 Planned:** Tokens, Tailwind mapping, typography and accessible primitives. Refs UX/DSN-003. Depends 007.
- **TASK-009 P1 Planned:** PostgreSQL/Prisma migrations and test DB. Refs DATA/ARC-005. Depends 007 and M0 schema decisions.
- **TASK-010 P1 Planned:** Structured logs, correlation, safe errors and health. Refs NFR-004/007. Depends 007.
- **TASK-011 P0 Planned:** Vitest/Playwright/scripts/GitHub Actions. Refs QA docs. Depends 007.

## M2 Tenant and identity
- **TASK-012 P0 Planned:** Tenant/domain persistence and seeded demo tenant. Refs FR-017/DATA. Depends 009, 003.
- **TASK-013 P0 Planned:** Trusted tenant context, scoped repositories, composite constraints. Refs SEC-001/FR-017. Depends 012. Exit: cross-tenant tests.
- **TASK-014 P0 Planned:** Approved identity provider, verification and secure sessions. Refs FR-004/SEC. Depends 002, 013.
- **TASK-015 P1 Planned:** Customer profile, membership, consent and account settings. Refs FR-005. Depends 014.
- **TASK-016 P0 Planned:** Owner/Manager/Staff RBAC and invitations/seed. Refs FR-014. Depends 013/014.

## M3 Public experience
- **TASK-017 P1 Planned:** Café profile, hours, contact, story and gallery data. Refs FR-002. Depends 012/013.
- **TASK-018 P1 Planned:** Structured menu domain, categories/items/options/prices/search/filter. Refs FR-003/SPEC-006. Depends 017.
- **TASK-019 P1 Planned:** Homepage, story, experience, rewards intro, gallery and visit-us pages. Refs UX/DSN. Depends 008/017.
- **TASK-020 P1 Planned:** WhatsApp click-to-chat and contact. Refs FR-016/SPEC-016. Depends 017.

## M4 Customer
- **TASK-021 P1 Planned:** Customer shell/dashboard/overview. Refs FR-006/UX-003. Depends 015.
- **TASK-022 P1 Planned:** Loyalty/visit history, rewards, offers and profile views. Refs FR-006/011. Depends 021 and M5 contracts.
- **TASK-023 P1 Planned:** Short-lived QR credential interface. Refs FR-007/SPEC-008. Depends 005/014/015.
- **TASK-024 P1 Planned:** Referral code/link and status UI. Refs FR-010. Depends referral contract.

## M5 Loyalty engine
- **TASK-025 P0 Planned:** Versioned programme/rules. Refs FR-009/SPEC-007. Depends 004/015.
- **TASK-026 P0 Planned:** Append-only points/stamps ledger, projection/reconciliation/reversals. Refs DATA/SPEC-007. Depends 025.
- **TASK-027 P0 Planned:** Atomic visit/spend/stamp/points/idempotency. Refs FR-007..009/SPEC-008. Depends 005/013/016/026.
- **TASK-028 P1 Planned:** Milestones and membership tiers. Refs FR-011. Depends 027.
- **TASK-029 P1 Planned:** Referral attribution, abuse controls and qualification. Refs FR-010/SPEC-009. Depends 015/027.
- **TASK-030 P0 Planned:** Reward issuance, redemption, expiry and cancellation. Refs FR-011/SPEC-010. Depends 026–029.
- **TASK-031 P2 Planned:** Campaign lifecycle, surprise rewards and controlled issuance. Refs FR-012/SPEC-011. Depends 025/030.

## M6 Business operations
- **TASK-032 P1 Planned:** Staff QR scanner, camera states and manual lookup. Refs FR-007/008. Depends 023/016.
- **TASK-033 P0 Planned:** Staff visit and reward redemption workflows. Refs FR-008/011. Depends 027/030/032.
- **TASK-034 P1 Planned:** Owner/manager dashboard and customer management. Refs FR-014/015. Depends 015/016.
- **TASK-035 P1 Planned:** Business menu, loyalty and reward administration. Refs FR-013/012. Depends 018/025/030.
- **TASK-036 P2 Planned:** Campaign/referral/staff management. Refs FR-010/012/014. Depends 029/031/016.
- **TASK-037 P1 Planned:** Analytics metrics/dashboard. Refs FR-015/SPEC-013. Depends 027/030/029/031.

## M7 Hardening
- **TASK-038 P0 Planned:** Security/tenant isolation review. Refs SEC. Depends M2–M6. Exit: no unresolved critical/high findings.
- **TASK-039 P1 Planned:** Accessibility, responsive and performance audit. Refs NFR-001..003. Depends M3–M6.
- **TASK-040 P1 Planned:** Backup, monitoring and restore drill. Refs NFR-004/007. Depends provider decision.

## M8 Release
- **TASK-041 P1 Planned:** Deterministic demo data/accounts/reset. Refs FR-019. Depends M2–M6.
- **TASK-042 P0 Planned:** Deploy, smoke tests, guides and acceptance report. Depends 038–041. Exit: full deployed customer/staff/owner journeys.

Split any task too large for one independently verifiable PR. Maintain requirement-to-test traceability.
