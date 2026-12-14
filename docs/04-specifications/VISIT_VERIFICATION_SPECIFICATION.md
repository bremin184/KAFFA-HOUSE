---
document_id: SPEC-008
title: Visit Verification Specification
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Visit Verification Specification
Approved flow: customer displays QR; staff scans; staff confirms qualifying spend; backend records visit and evaluates loyalty. Token must be opaque, signed/cryptographically verifiable, short-lived, purpose- and tenant-bound. Never encode reusable customer ID/phone/points. Exact TTL, rotation and replay policy are blocking decisions.

Flow: authenticate staff → resolve tenant → submit token → validate signature/expiry/purpose/tenant/membership → show masked confirmation → staff enters amount/currency → check policy/duplicate/idempotency → atomic visit+ledger+campaign/milestone+audit → show persisted result. Manual lookup fallback uses same service. Fail closed on offline award/redemption unless approved. Errors: expired/invalid/wrong tenant/revoked/duplicate/invalid amount/unauthorized/DB/network. Client cannot set points/stamps.
