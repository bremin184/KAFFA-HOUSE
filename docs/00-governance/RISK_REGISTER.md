---
document_id: GOV-007
title: Risk Register
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Risk Register
| ID | Risk | Mitigation |
|---|---|---|
| R-001 | Cross-tenant data leak (critical) | Trusted context, scoped repos, composite constraints, adversarial tests, evaluate RLS |
| R-002 | Duplicate awards/redemptions | Atomic transactions, idempotency, unique constraints, concurrency tests |
| R-003 | QR replay/forgery | Opaque short-lived token, signature, tenant/purpose binding, replay control |
| R-004 | Duplicate customer identities | Phone normalization, verified contact, approved linking policy |
| R-005 | OTP cost/delivery | Provider evaluation, rate limits, dev adapter, budgets |
| R-006 | Misleading demo analytics | Seed labels, metric definitions, reconciliation |
| R-007 | Unlicensed imagery | Asset register and rights review |
| R-008 | Scope creep into POS/ordering | Explicit exclusions and change control |
| R-009 | Privacy/consent failure | Consent ledger, opt-out, retention/deletion policy review |
| R-010 | Hosting cost | Low-cost providers, quotas, alerts |
| R-011 | Qualifying spend misrepresented as revenue | Label clearly; no POS means not total revenue |
| R-012 | Kaffa House name conflicts with an existing or earlier mark/business use | Treat as a demo working name only until KIPI clearance; complete TM27 search and review relevant goods/services/classes before public commercial use |
