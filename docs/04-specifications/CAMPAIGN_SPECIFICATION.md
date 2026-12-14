---
document_id: SPEC-011
title: Campaign Specification
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Campaign Specification
Types: welcome, birthday, referral, double-points, seasonal, surprise and inactive-customer win-back. Lifecycle Draft → Scheduled → Active → Paused/Completed/Cancelled. Fields: name, description, type, dates, tenant timezone, eligibility, reward, caps, per-customer limit, version and actor. First release supports configuration and controlled/manual execution; no automated WhatsApp. Issuance idempotent/auditable. Metrics only from recorded eligible/participated/issued/redeemed events; no invented opens/clicks/revenue attribution.
