---
document_id: SPEC-013
title: Analytics Specification
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Analytics Specification
Every metric tenant-scoped, time-bounded, timezone-aware and calculated from persisted records. Define visible range/filter and numerator/denominator. Proposed definitions: registrations=distinct active memberships created in period; active members=distinct members with qualifying visit or loyalty txn in period (activity definition needs approval); verified visits=count non-reversed visits by business date; repeat rate=customers with 2+ qualifying visits / customers with ≥1; frequency=visits / distinct visiting customers; points issued=sum positive earning ledger deltas, reversals separately; rewards redeemed=count completed redemptions; referral conversion=qualified referrals / attributed cohort (cohort definition explicit); campaign counts from recorded events; inactive=last qualifying visit older than configured window; qualifying spend=sum spend on non-reversed visits, NOT total café revenue without POS. Zero denominator shown N/A. Demo sample label mandatory.
