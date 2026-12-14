---
document_id: QA-001
title: Testing Strategy
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Testing Strategy
Unit tests for pure rules/calculations: points rounding/caps, stamps, milestones, tiers, referral, reward state/expiry/reversal, analytics, phone normalization and QR claims. Integration tests against real test PostgreSQL: registration, tenant resolution, scoped repositories, visit+ledger atomicity, idempotency/concurrency, referral, reward redemption, campaign and audit. Playwright E2E: visitor browse/menu/contact; customer register/loyalty/referral; staff scan/visit/redeem; owner menu/rules/campaign/analytics; two-tenant adversarial tests.

Use deterministic fixtures and isolated DB; no production customer data. Inject clock for expiry/timezone. Expected future scripts: format:check, lint, typecheck, test, test:integration, test:e2e, build. Do not claim scripts exist before M1. Run relevant checks during task, before commit, PR, merge, milestone and release. Never weaken tests to pass CI.
