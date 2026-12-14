---
document_id: SPEC-007
title: Loyalty Specification
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Loyalty Specification
## Model
Tenant LoyaltyProgram has versioned rules. Customer LoyaltyAccount. Points/stamps via append-only LoyaltyTransaction; balances are projections, never authoritative mutable fields.
## Five mechanisms
1. Visit stamps: staff-verified qualifying visit; dedup and reversal policy. 2. Points: verified spend x versioned rule; illustrative 1 point/KSh100 only; rounding, exclusions, minimum, cap and currency unresolved. 3. Referrals: unique tenant code; new customer attribution; reward both after approved qualifying event; reject self/duplicate/existing/multiple. 4. Milestones: visits, points or campaign thresholds; distinguish 100th registration, 100th tenant visit and personal 100th visit. 5. Surprise rewards: selected/random/campaign cohort with deterministic auditable eligibility and caps. Configurable tiers (Regular/Gold/VIP examples); qualification/downgrade policy unresolved.
## Ledger
Types: EARN_POINTS, REDEEM_POINTS, REVERSE_EARN, ADJUST_POINTS, EXPIRE_POINTS, EARN_STAMP, REVERSE_STAMP. Signed deltas; immutable after commit. Adjustment needs reason/actor/audit. Rule version snapshot stored per earning. Rule changes do not rewrite history.
## Atomicity
Visit + visit idempotency + spend + stamps + points + milestone/campaign evaluation + audit must be atomic where one business event. Duplicate same key/payload returns original; same key/different payload conflict. Concurrent requests create one effect. Reward redemption is atomic one-time. Expiry explicit ledger transaction, not silent deletion.
## Acceptance
Test rounding, caps, reversals, rule versions, duplicate/concurrent requests, expiry, tier/milestone edges, tenant isolation and ledger reconciliation.
