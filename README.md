# KAFFA HOUSE

**White-label, multi-tenant café customer experience and loyalty SaaS**  
**Demonstration tenant:** Kaffa House (fictional coastal coffee house; name clearance pending)  
**Baseline:** documentation-only; proposed for owner review  
**Date:** 2026-12-14

This package defines a reusable commercial product, not merely a café website. It contains product requirements, architecture, design system, domain contracts, execution governance, tasks, tests and operations. It does not contain an implemented app and makes no claims of completed tests, GitHub CI or deployment.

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
M0 documentation baseline is proposed for owner review. No application code is included. M1 implementation must not begin until M0 is approved and blocking decisions are resolved or explicitly deferred.
