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

TASK-015 adds authenticated customer account routes, restricted to the active CUSTOMER membership from the hostname-resolved tenant and session:

- `GET /api/customer/account` returns the caller's active membership status, own profile, marketing settings and consent history.
- `GET /api/customer/account/profile` reads only the caller's display name; `PATCH` accepts only `{ "displayName": string | null }`.
- `GET /api/customer/account/settings` returns EMAIL/SMS/WHATSAPP marketing preferences; `PATCH` accepts a non-empty subset of `{ "marketing": { "email": boolean, "sms": boolean, "whatsapp": boolean } }`.
- `GET /api/customer/account/consents` returns the technical purpose, `pending-owner-approval-v1` disclosure status (`PENDING_OWNER_APPROVAL`), and the caller's consent event history including each event purpose. `POST` accepts the same marketing preference subset and appends every explicit grant/withdrawal, including repeated values, with a server timestamp and policy label. Writes serialize per tenant/customer/purpose in a transaction.

Mutations require same-origin and CSRF validation and are rate limited. All reads and writes use tenant and authenticated user IDs from trusted server context. Client tenant identifiers and extra fields are rejected/ignored by strict validation. Errors do not include database details. `PENDING_OWNER_APPROVAL` explicitly means there is no approved customer disclosure text; it does not represent approved legal wording or authorize campaign delivery. These endpoints do not deliver messages; no retention period is established here.
