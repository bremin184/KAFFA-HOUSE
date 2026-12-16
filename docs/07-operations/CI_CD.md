---
document_id: OPS-003
title: CI/CD
version: 0.1.0
status: approved
owner: project-owner
last_reviewed: 2026-12-16
---

# CI/CD
CI runs for PRs to `develop` and `main`, and pushes to `develop`. `verify` uses Node from `.nvmrc`, `npm ci`, formatting, lint, typecheck, Prisma schema validation and client generation, unit tests, committed migration deployment and status against a fresh PostgreSQL service, integration tests and production build. The schema is currently empty and has no product migrations; CI does not fabricate one. `docker-build` builds runner and migrator images. `e2e` runs on PRs targeting `main`. Security workflow runs `npm audit --audit-level=high` and dependency review on PRs. GitHub vulnerability alerts and the dependency graph are enabled for this repository. The deploy workflow publishes GHCR images on pushes to `main`; its deploy job is gated by `DEPLOY_TARGET` and deliberately fails until a target-specific adapter, credentials, configuration and health check are implemented. H3/H4 are therefore release blockers. Dev/test/preview/prod use separate databases and credentials. Migrations are reviewed and compatibility-aware; deploy smoke tests must fail the workflow when unhealthy. Roll back the app only when schema-compatible; DB restore is a separate incident procedure. Secrets stay in GitHub/environment settings or on the host, never in Git.
