---
document_id: SPEC-003
title: API Contracts
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-16
---

# API Contracts

Logical use cases: public profile/menu; customer register/verify; customer loyalty; issue QR; staff verify visit; manual visit; staff customer lookup; redeem reward; create/attribute referral; owner analytics; menu CRUD; loyalty rule update. Each protected call uses session, trusted tenant, role and Zod. Visit input: QR token, qualifying amount/currency, idempotency key. Redemption: issuance/credential and key. Never accept authoritative tenant_id, points_delta, stamps_delta, reward state or staff identity from client. DTOs independent of Prisma. See API standards for errors/pagination.

TASK-014 adds the identity-only routes documented in `AUTHENTICATION_SPECIFICATION.md`. These routes use the existing hostname-resolved tenant context; no request-supplied tenant ID or forwarded-host value selects a tenant. The session check endpoint returns state only. The logout endpoint requires same-origin and CSRF checks. These routes do not implement roles or authorize later business API operations; those remain subsequent tasks.
