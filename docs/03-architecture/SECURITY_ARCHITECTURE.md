---
document_id: ARC-008
title: Security Architecture
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Security Architecture
Threats: cross-tenant leak, IDOR, privilege escalation, session theft, QR forgery/replay, duplicate award/redemption, referral abuse, unsafe uploads, injection/XSS, CSRF, rate bypass and PII leakage. Controls: server authn/authz and tenant context; Zod; safe rendering; CSRF defence; secure cookies; rate limits; short-lived opaque signed QR; idempotency/DB constraints; upload sniff/size/decode; least privilege; secrets manager; audit; redact tokens/PII.

Owner: full tenant administration. Manager: scoped menu/customer/loyalty/campaign/analytics; owner-only actions excluded. Staff: service-purpose lookup, visit verification, redemption. Customer: own membership/account only. Visitor: public content. Field-level Manager permissions require final approval.

QR binds purpose, tenant and expiry; staff confirmation mandatory. Incident response and notification process must exist before production.
