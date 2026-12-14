---
document_id: OPS-001
title: Git Workflow
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Git Workflow
`main` is protected stable integration/release. Each milestone has integration branch `milestone/M#-description`; each task uses `<type>/TASK-###-description` from active milestone and PRs into it. At milestone exit run full tests, update docs, PR to main, CI/review, merge, tag if appropriate, create next milestone branch from updated main.

Lifecycle: Ready task/deps → clean tree/latest branch → task branch → bounded implementation → tests → full diff review → Conventional Commit → push verified increment → PR → CI/review → merge → update backlog/status. One task per branch. Never force-push shared/protected branches.

Examples: `feat(tenancy): resolve trusted tenant context`; `feat(loyalty): add append-only points ledger`; `fix(rewards): prevent duplicate redemption`; `test(visits): cover idempotent visit creation`; `docs(architecture): define tenant isolation`. Push meaningful verified work regularly; target 30–60 minutes when coherent increment exists, never empty/timer-driven commits.
