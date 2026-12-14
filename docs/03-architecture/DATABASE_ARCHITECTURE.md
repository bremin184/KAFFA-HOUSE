---
document_id: ARC-005
title: Database Architecture
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Database Architecture
Proposed shared PostgreSQL with `tenant_id` on tenant-owned rows, explicit tenant-scoped repositories and composite tenant/resource constraints. Evaluate RLS as defence in depth only after pooled-connection/session context safety is proven. Opaque primary keys; tenant-local uniqueness; FKs; indexes on tenant + common filter/sort. Restrict mutation/deletion of ledger/redemption/audit; corrections are compensating rows. Atomic transactions for visits/ledger/rewards. Migrations forward-compatible; production rollback is corrective migration or verified restore, not blind down migration. Backups require restore drills.
