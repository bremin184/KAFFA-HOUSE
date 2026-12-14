---
document_id: SPEC-010
title: Reward Specification
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Reward Specification
Reward definition is distinct from issuance/entitlement. Lifecycle: Locked (catalogue, not issued), Available, Redeemed, Expired, Cancelled. Eligibility server-evaluated. Issuance records source (points/stamp/milestone/referral/campaign), rule version and expiry. Redemption requires staff authorization and atomic one-time state transition; concurrent second request conflicts. Record actor, timestamps, validity and cancellation/reversal reason. Customer sees requirements, status, expiry and instructions; never show Available before persisted issuance.
