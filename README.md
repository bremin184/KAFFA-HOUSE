# KAFFA HOUSE

**White-label, multi-tenant café customer experience and loyalty SaaS**  
**Demonstration tenant:** Kaffa House (fictional coastal coffee house; name clearance pending)  
**Baseline:** TASK-000 walking skeleton in progress
**Date:** 2026-12-16

This repository defines a reusable commercial product, not merely a café website. It contains product requirements, architecture, design system, domain contracts, execution governance, tasks, tests and operations. The TASK-000 slice adds a minimal Next.js app and `/api/health` walking skeleton; no customer, staff or business product features are implemented yet.

## Local development

Use Node.js 22 (see `.nvmrc`) and Docker Compose v2.

```powershell
npm ci
Copy-Item .env.example .env
npm run db:up
npm run dev
```

The application runs at `http://localhost:3000`; the health route is `http://localhost:3000/api/health`. `docker compose --profile app up --build` runs the containerized app with the local development database. The environment example contains placeholders only; replace them with locally generated secrets when a feature needs them. Never use these local values in production.

Run `npm run verify` for formatting, lint, types, Prisma validation/client generation, unit/integration tests and a production build. Integration tests require the isolated `db_test` service from `npm run db:test:up`; `npm run db:test:reset` recreates only that ephemeral service. Never use the test reset against the persistent development database. Use `npm run db:migrate:dev -- --name <migration_name>` only in development, and `npm run db:migrate:deploy` to apply committed migrations. Run the browser smoke test with `npm run test:e2e`.

## Read in order
1. `AGENTS.md`
2. `docs/00-governance/PROJECT_CONSTITUTION.md`
3. `docs/00-governance/DECISION_LOG.md` and `AMBIGUITY_PROTOCOL.md`
4. `docs/01-product/PRODUCT_MASTER_SPECIFICATION.md`
5. `docs/02-design/BRAND_GUIDELINES.md`
6. `docs/02-design/DESIGN_SYSTEM.md`
7. `docs/03-architecture/SYSTEM_ARCHITECTURE.md`
8. `docs/04-specifications/DOMAIN_SPECIFICATIONS.md`
9. `docs/05-execution/TASK_BACKLOG.md`
10. `docs/06-quality/TESTING_STRATEGY.md`
11. `docs/08-records/IMPLEMENTATION_STATUS.md`

## Demonstration tenant
Kaffa House is the fictional coastal coffee-house brand used to demonstrate the product. Its name is inspired by the historic Kaffa/Kafa region in southwestern Ethiopia, associated with the botanical origins of Arabica coffee. This is an inspiration reference only: the fictional café makes no claim of Ethiopian ownership, sourcing or provenance, and the proposed etymological link between Kaffa and the word *coffee* is not treated as settled fact. See `docs/02-design/BRAND_GUIDELINES.md` for the complete identity and usage rules. The name is selected for this demo but is not legally cleared; complete a formal KIPI search before public commercial use.

## Product direction
One fictional café; white-label tenant-ready SaaS; three connected experiences (public website, customer account, staff/business management); responsive web (not PWA-first/native); database-driven photographic KSh menu; WhatsApp click-to-chat only; staff-scanned customer QR; combined loyalty (stamps, spend points, referrals, milestones, surprise rewards, configurable tiers); no ordering, payment, delivery, POS, automated WhatsApp messaging or 3D.

## Source and authority
The supplied foundational café product brief is the product authority. The MAREÉ ZIP was inspected for documentation structure, governance, agent instructions, task execution, Git workflow and quality gates only. MAREÉ-specific resort, 3D, scene, booking and technology requirements were excluded. See `docs/DOCUMENTATION_VALIDATION_REPORT.md`.

## Status
The owner-approved TASK-000 decision register closes TASK-001..006 and authorizes the walking skeleton. Application CI and the container image are being verified. Hosting target H3 and deploy secrets H4 are not configured, so production deployment remains blocked. No successful deploy or production URL is asserted.
