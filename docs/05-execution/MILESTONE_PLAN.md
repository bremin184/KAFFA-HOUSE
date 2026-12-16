---
document_id: EXE-003
title: Milestone Plan
version: 0.1.0
status: approved
owner: project-owner
last_reviewed: 2026-12-16
---

# Milestone Plan
| Milestone | Tracking | Exit gate |
|---|---|---|
| M0 | GitHub milestone + `v0.0.0` only if used | Owner-approved defaults recorded; traceability validated |
| M1 | GitHub milestone; `v0.1.0` after successful deploy | Clean setup, migrations, tests, build, CI, walking skeleton |
| M2 | GitHub milestone | Auth/RBAC and adversarial isolation tests |
| M3 | GitHub milestone | Public routes, responsive/accessibility/visual review |
| M4 | GitHub milestone | Customer journey and ownership tests |
| M5 | GitHub milestone | Ledger, concurrency, referral/redemption tests |
| M6 | GitHub milestone | Staff/owner journeys, analytics and permissions |
| M7 | GitHub milestone | Security, performance, backup/restore readiness |
| M8 | GitHub milestone | Deployed full-journey acceptance |

Task branches originate from `develop`; milestone branches are not used. Tag `v0.<M>.0` on `main` only at the milestone release gate. M0 owner review is superseded for TASK-000 by the approved decision register in `DECISION_LOG.md` dated 2026-12-16.
