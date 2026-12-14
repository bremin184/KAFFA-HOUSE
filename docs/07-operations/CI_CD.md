---
document_id: OPS-003
title: CI/CD
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# CI/CD
After M1, PR pipeline: checkout, `npm ci`, format, lint, typecheck, unit, integration against isolated PostgreSQL, production build, Playwright critical E2E, dependency/security checks. Dev/test/preview/prod use separate databases and credentials. Preview on PR; production via protected release. Migrations are reviewed and compatibility-aware. Post-deploy smoke tests. Rollback app only when schema-compatible; DB restore is separate incident procedure. Current workflow is documentation bootstrap only, not app CI.
