# AGENTS.md instructions replace all previously provided AGENTS.md instructions.

# KAFFA HOUSE — Agent Operating Instructions
Mandatory for every human/AI contributor.

## Read first
Read this file; Constitution; Documentation Policy; Decision Log; Ambiguity Protocol; Change Control; Execution Protocol; Task Backlog; Implementation Status; then all documents referenced by the assigned task. Inspect actual repo, branch, `git status`, commits, scripts and relevant code. A previous chat summary is not a substitute.

## Authority
Owner-approved decisions and constitution bind. Proposed decisions are not approval. Existing code shows implementation state, never silently overrides product requirements. Conflicts require an ambiguity report. Kaffa House is fictional: do not invent real-world address, phone, opening hours, awards, sourcing claims, licences or successful external delivery.

## Scope rules
Work only on a `Ready` task or explicit assignment. Preserve three experiences: public hospitality website, customer loyalty app, business/staff operations. Backend is authoritative for tenant access, visits, points, stamps, referrals, milestones, QR and redemptions. No 3D, ordering, payments, delivery, POS, native app, marketplace or automated WhatsApp campaigns without approved change control. No fake backend or frontend-only business logic.

## Ambiguity
A=blocking security/data/major architecture/irreversible/conflicting decision: stop affected work and request decision. B=material but reversible: recommend with trade-offs. C=low-risk conventional detail: decide and record if useful. D=creative within brand: use judgement without changing identity. Block only dependent work.

## Owner-approved bootstrap defaults
For TASK-000, proceed on decisions DEC-001..013 in the owner-approved register dated 2026-12-16. These decisions close TASK-001..006 and supersede conflicting proposed values in project docs. Do not stop to re-ask those decisions. Continue local work when a remote, authentication or human-only prerequisite is unavailable; report push, PR, CI, protection and deployment evidence as blocked/not verified until observed. No real customer PII before the DEC-013 privacy review.

## Task workflow
Select highest-priority Ready task with dependencies complete; inspect repo; create one task branch from updated `develop` per DEC-012; implement bounded increment; test; inspect full diff; update docs; commit Conventional Commit; push verified work; PR to `develop`; satisfy CI/review; update backlog/status. Milestones are tracked in GitHub and release tags, not integration branches.

## Verification
Run applicable format, lint, typecheck, unit, integration, E2E, build, security, accessibility and visual checks. Report exact commands/results and checks not run. Never claim unverified commit, push, merge, CI, deployment or external delivery.

## Completion report
```text
Task ID / Outcome / Objective / Summary / Requirements / Files / DB/API changes / Tests + exact commands / Evidence / Security / Branch + commit / Push + PR / Known issues / Docs updated / Next Ready task
```

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
