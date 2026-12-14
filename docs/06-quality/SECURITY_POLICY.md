---
document_id: QA-003
title: Security Policy
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Security Policy
Least privilege; server authn/authz; tenant context never client-authoritative; validate inputs; secure cookies/CSRF; rate-limit auth/QR/referral/search/mutations; QR forgery/expiry/replay protection; idempotent ledger/redeem; append-only audit; sniff/size/decode uploads; secret/environment separation; no OTP/token/cookie/PII logs; dependency scanning; incident response before production.
