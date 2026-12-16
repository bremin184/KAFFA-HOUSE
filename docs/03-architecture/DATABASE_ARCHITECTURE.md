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

## Implemented database foundation (TASK-009)
Prisma 7 CLI configuration reads `DIRECT_URL` for direct migration operations; future runtime Prisma Client connections use `DATABASE_URL` through the configured driver adapter. The current Prisma schema intentionally has no product models or migrations. Tenant and tenant-domain tables remain assigned to TASK-012. Development migration generation is local-only; CI applies committed migrations with `migrate deploy` to a fresh PostgreSQL service. The isolated Compose `db_test` service is tmpfs-backed and its reset script validates the local Docker context, Compose service definition, ownership labels, and mount before removing only that service.
