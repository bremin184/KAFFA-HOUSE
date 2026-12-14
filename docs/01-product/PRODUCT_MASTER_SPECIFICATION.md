---
document_id: PRD-001
title: Product Master Specification
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Product Master Specification
## Definition
A configurable white-label SaaS for independent cafés/small restaurants. Kaffa House is the fictional coastal demonstration tenant. Each tenant owns brand, website, business information, menu, customers, staff, loyalty programme, rewards, campaigns, analytics and configuration.

## Actors
Visitor (anonymous discovery); Customer (authenticated loyalty member); Staff (visit and redemption operations); Manager (day-to-day business operations); Owner (full tenant administration); Platform Administrator (future platform-level role, not part of initial tenant app).

## Experiences
**Public:** Home, Menu, Our Story, Experience, Rewards, Visit Us, Gallery, FAQ, Contact. No login required. **Customer:** registration/login, overview, loyalty, points/visit history, rewards, referrals, offers, membership, profile/settings. **Business/staff:** overview, customers, menu, loyalty, rewards, referrals, campaigns, staff, QR visits, redemptions, analytics, profile and audit.

## Success cycle
Discover → browse menu → register → loyalty account → customer QR → staff scan → staff confirms spend → backend visit and ledger transaction → milestone/reward eligibility → customer sees progress → staff redeems → owner sees activity. All use persisted data and shared business logic.

## Functional requirements
FR-001 public access; FR-002 tenant profile; FR-003 structured menu; FR-004 authentication; FR-005 own profile/membership; FR-006 authoritative loyalty view; FR-007 QR credential; FR-008 staff visit; FR-009 backend points/stamps; FR-010 referral; FR-011 milestone/tier; FR-012 rewards/campaigns; FR-013 menu management; FR-014 staff/permissions; FR-015 analytics; FR-016 WhatsApp click-to-chat; FR-017 tenant isolation; FR-018 audit; FR-019 labelled demo data; FR-020 responsive/accessibility. Detailed criteria in PRODUCT_REQUIREMENTS.

## Loyalty mechanisms
1 visit stamps; 2 points from verified qualifying spend; 3 two-sided referral after qualifying event; 4 configurable milestones (distinguish 100th registration, 100th tenant visit and a customer's 100th visit); 5 surprise rewards/campaigns; configurable membership tiers. All require eligibility, versioned rules, atomic issuance, reversal, expiry, duplicate/concurrency policy and audit.

## First release exclusions
Ordering, payments, delivery, POS, native apps, PWA-first/offline, automated WhatsApp Business messaging, marketplace, AI recommendations, complex subscription billing, full tenant provisioning and multiple physical demo branches.

## Success measures
End-to-end customer/staff/owner journeys; no cross-tenant access; ledger reconciliation; idempotent concurrent visit/redemption; public menu editable without deploy; responsive/accessibility review; analytics reconcile to records. Example point rates and thresholds are illustrative until approved.
