---
document_id: OPS-001
title: Git Workflow
version: 0.1.0
status: approved
owner: project-owner
last_reviewed: 2026-12-16
---

# Git Workflow
`main` is production. `develop` is integration. Task branches use `feat|fix|docs|test|chore/TASK-###-slug`, start from `develop`, and squash-merge into `develop`. Milestones are GitHub milestones plus tags (`v0.<M>.0` on `main`), not branches. Promote green `develop` to `main` by merge PR when a slice is demoable, or at least each working day while green. Hotfix branches start from `main`, PR to `main`, then merge `main` back into `develop`.

Lifecycle: Ready task/deps → clean tree and updated `develop` → task branch → bounded implementation → tests → full diff review → Conventional Commit → push verified increment → PR → CI/review → squash-merge → update backlog/status. One task per branch. Never force-push shared/protected branches. If remote/auth is unavailable, continue independent local work and record all external steps as blocked/not verified; resume pushes in order when ready.

Examples: `feat(tenancy): resolve trusted tenant context`; `feat(loyalty): add append-only points ledger`; `fix(rewards): prevent duplicate redemption`; `test(visits): cover idempotent visit creation`; `docs(architecture): define tenant isolation`. Push meaningful verified work regularly; target 30–60 minutes when coherent increment exists, never empty/timer-driven commits.
