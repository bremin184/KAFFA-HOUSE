---
document_id: QA-003
title: Security Policy
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-18
---

# Security Policy

Least privilege; server authn/authz; tenant context never client-authoritative; validate inputs; secure cookies/CSRF; rate-limit auth/QR/referral/search/mutations; QR forgery/expiry/replay protection; idempotent ledger/redeem; append-only audit; sniff/size/decode uploads; secret/environment separation; no OTP/token/cookie/PII logs; dependency scanning; incident response before production.

For TASK-016, authorization MUST use the current active membership and SPEC-012 permission IDs on every server-side operation; deny by default; never trust role, tenant or actor data supplied by clients. Owner-only invitation and membership operations are enforced server-side. Membership deactivation/role change revoke tenant sessions atomically. Invitation tokens are high-entropy, single-use, tenant/email/role-bound and stored only as digests; acceptance is concurrency-safe and generic on invalid/mismatched state. Invitation and role lifecycle audit records are append-only and exclude secrets/unnecessary PII. Test requirements are TEST-067..084. Production email invitations remain disabled pending AMB-011..013; this is a proposed control baseline, not a completed security review or legal approval.
