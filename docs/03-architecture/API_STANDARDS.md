---
document_id: ARC-011
title: API Standards
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# API Standards

Next.js route handlers/server actions are transport only. Validate with Zod; return explicit DTOs, never Prisma records. ISO UTC timestamps; integer money/currency. Error shape: `{ error: { code, message, fieldErrors, correlationId } }`. Status: 400 invalid, 401 unauthenticated, 403 forbidden, 404 absent/not visible, 409 conflict, 422 business rule, 429 rate limit, 500 safe internal. Bound pagination and allowlisted filters. Mutations require auth, tenant, validation and idempotency where effects can duplicate. Never accept client-authoritative tenant, points/stamps delta, staff identity or reward status.

TASK-016 protected routes load the active membership role from the database and authorize by stable permission IDs in SPEC-012. Unknown permissions deny. Tenant context comes only from the verified host; actor identity only from the session. The invitation lifecycle implementation is in progress on `feat/TASK-016-staff-invitations`; acceptance errors are generic and do not expose token validity, global-account existence, or internal provider/database details. Invitation and membership writes append audit events in their database transactions. Manager permissions include visit verification, reward redemption, menu/loyalty-rule/campaign management and scoped masked contact access. Owner `customer.contact.read` allows record-specific unmasked email/phone in the current tenant, without address, global identity enumeration or exports; Staff has no customer contact access. See SPEC-012/017. AMB-011 gates new-user enrollment, AMB-012 retention/deletion/cleanup, AMB-013 production email delivery/invitation operations, and AMB-014 production Owner provisioning, multiple-Owner policy and ownership transfer. These do not block independent RBAC and Manager/Staff authorization; only dependent invitation/provisioning operations stay gated.
