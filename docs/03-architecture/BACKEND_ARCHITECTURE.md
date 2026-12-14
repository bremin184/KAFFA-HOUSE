---
document_id: ARC-004
title: Backend Architecture
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Backend Architecture
Layers: transport (auth/context/schema/error mapping), application (use cases/orchestration/transactions), domain (policies/calculations/invariants), infrastructure (Prisma repos, auth/storage/clock/IDs/logging adapters). No business logic in React. Tenant-aware repositories require trusted context. Idempotency for visits, referral qualification, redemptions and adjustments. Stable error codes; no raw DB errors. UTC timestamps; business date in tenant timezone. Money as integer minor units plus currency; precision policy must be decided before schema lock.
