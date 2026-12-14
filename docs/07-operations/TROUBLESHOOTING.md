---
document_id: OPS-008
title: Troubleshooting
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Troubleshooting
Tenant not resolved: inspect host/domain mapping/cache; never bypass by client tenant ID. OTP failure: provider, rate limit, normalization, expiry; never log OTP. QR failure: camera permission, HTTPS, token expiry, staff session; manual lookup fallback. Duplicate visit: inspect idempotency/business date; do not delete ledger. Redemption conflict: inspect issuance/redemption; do not retry with new key to bypass. Missing image: asset metadata/storage/rights; fallback preserves layout. Analytics mismatch: timezone, range boundaries, reversals, denominator and sample filter; reconcile source rows.
