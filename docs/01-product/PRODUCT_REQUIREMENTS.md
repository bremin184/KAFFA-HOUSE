---
document_id: PRD-002
title: Functional and Non-functional Requirements
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-18
---

# Requirements

## Business

BR-001 premium digital presence; BR-002 repeat visits; BR-003 referrals/new customers; BR-004 owner engagement insight; BR-005 reusable multi-tenant product.

## Functional

FR-001 public browsing without auth; FR-002 tenant profile/hours/location/contact/gallery; FR-003 searchable/filterable structured menu; FR-004 register/login/logout; FR-005 own profile; FR-006 loyalty balance/history from ledger; FR-007 opaque QR; FR-008 staff visit/spend verification; FR-009 backend points/stamps; FR-010 referral attribution/qualification; FR-011 milestones/tiers; FR-012 reward/campaign; FR-013 menu CRUD; FR-014 staff/role management; FR-015 persisted analytics; FR-016 WhatsApp link; FR-017 tenant isolation; FR-018 audit; FR-019 seeded data labelled; FR-020 responsive/accessibility.

For TASK-016, FR-014 is specified by SPEC-012 and SPEC-017: Owner-only staff invitation and membership administration; explicit Owner/Manager/Staff permission IDs; deny-by-default server-side checks; tenant isolation; membership deactivation and role changes revoke sessions; append-only audit. Owner-approved decisions DEC-014..016 apply. Invitation first-use account creation, retention and production delivery remain owner-approval gates AMB-011..013; ownership lifecycle remains AMB-014. This text does not mark the feature implemented or authorize production use.

## Non-functional

NFR-001 WCAG 2.2 AA target; NFR-002 responsive at 390/768/1024/1440 and fluid widths; NFR-003 measurable performance budget; NFR-004 transactional reliability and truthful failure states; NFR-005 threat-modelled security; NFR-006 modular maintainability; NFR-007 structured observability without PII leakage; NFR-008 provider portability; NFR-009 data integrity; NFR-010 SEO; NFR-011 privacy/retention; NFR-012 cost controls.

## UX

UX-001 public prioritizes brand/photo/menu/location; UX-002 menu is readable HTML; UX-003 loyalty progress is clear; UX-004 staff operations are fast; UX-005 owner dashboard is actionable; UX-006 loading/empty/error/success states; UX-007 reduced motion. Each requirement maps to tasks/tests in DEPENDENCY_MAP and ACCEPTANCE_TESTS.
