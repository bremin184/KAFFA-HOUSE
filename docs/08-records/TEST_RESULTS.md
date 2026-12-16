---
document_id: REC-002
title: Test Results
version: 0.1.0
status: approved
owner: project-owner
last_reviewed: 2026-12-16
---

# Test Results
TASK-000 local checks executed on Node 22.24.0 on 2026-12-16. `npm run verify` passed: Prettier check, ESLint, TypeScript check, 4 Vitest unit tests, 1 PostgreSQL integration test against isolated `db_test`, and production Next.js build. `npm run test:e2e` passed (1 Playwright health smoke test using local Chrome). `npm audit --audit-level=high` previously reported 0 vulnerabilities; the GitHub audit job also passed. `docker compose config --quiet` passed. PR #2 GitHub Actions passed `verify`, `docker-build` (runner and migrator), `audit`, and `dependency-review`. E2E was skipped because this PR targets `develop`; the local E2E check passed. Local Docker Engine stopped during image setup, so no local image runtime check is claimed.

TASK-009: `npm run db:test:reset` passed and confirmed the recreated tmpfs-backed `db_test` service healthy. `npm run db:validate` and `npm run db:generate` passed. With `DATABASE_URL` and `DIRECT_URL` set to the isolated `kaffa_test` database, `npm run db:migrate:deploy` passed with no product migrations, and `npm run db:migrate:status` reported the schema up to date; no product tables or migration files exist. An earlier unit run passed 13 tests before the final migration-status guard tests were added. Local `npm run verify` later stopped at lint because `node_modules` was incomplete (`Cannot find module './eslint/FlatESLint'`). Repeated `npm ci` recovery attempts ended with npm `Exit handler never called!`, so the final local full suite did not complete. PR #4 GitHub Actions on a clean runner passed `verify` (including all unit and integration tests, Prisma validate/generate/migrate/status, build), `docker-build`, `audit`, and `dependency-review`; E2E was skipped for a `develop`-target PR. PR #4 merged as `dd2be4c7879a64ac5da31c24e453efd9acc1d942`.

TASK-012 local verification used Node 24.12.0 because Node 22 was unavailable on this workstation. `npm ci --no-audit --no-fund` completed. `npm run db:test:reset` recreated only the healthy tmpfs-backed test service. Against `kaffa_test` only, `npm run db:migrate:deploy` applied `20261216090000_tenant_domain_foundation`; `npm run db:migrate:dev -- --name tenant_domain_foundation` reported no drift; `npm run db:migrate:status` reported up to date; and `npm run db:seed` completed. `npm run verify` passed formatting, lint, typecheck, Prisma validate/generate, 29 unit tests, 3 PostgreSQL integration tests, and production build. `npm run test:e2e` passed 1 Playwright health smoke test. GitHub CI pending PR creation.
