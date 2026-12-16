---
document_id: ARC-002
title: System Architecture
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# System Architecture
Tenant-aware modular monolith: one deployment and relational DB initially. Browser experiences call Next.js route/server-action boundary; trusted auth + tenant context + authorization; application services orchestrate domain logic; repositories/transactions persist to PostgreSQL; adapters isolate auth, storage, email and jobs.

Domains: tenancy, identity, café profile, menu, customers, visits, loyalty, rewards, referrals, campaigns, analytics, audit. UI never imports DB internals; domain never imports route components. Shared infrastructure contains no product rules.

Request lifecycle: resolve session → resolve tenant from verified host/membership → authorize → validate → invoke use case → scoped transaction → audit/event → typed response. Do not expose tenant existence. External messages are post-commit; no provider call inside DB transaction.

Visit transaction must coordinate visit, idempotency, qualifying spend, stamps, points, milestones/campaign eligibility and audit. Reward redemption is atomic and idempotent.

**TASK-013 request boundary:** Server-rendered tenant routes call the server-only typed tenant-context accessor. It reads the incoming `Host` header and the persisted `TenantDomain` mapping only; it does not accept tenant identifiers from query parameters, bodies, or caller headers. Unknown/malformed mappings return generic not-found; database failures fail closed. Platform health checks do not require tenant context. Forwarded-host trust is not configured, so `X-Forwarded-Host` is ignored.
