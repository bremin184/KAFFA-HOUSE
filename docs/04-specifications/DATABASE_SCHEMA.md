---
document_id: SPEC-002
title: Database Schema
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-16
---

# Logical Database Schema

This is a logical model; implemented entities are described by their task-specific physical schema sections below. Identity and currency conventions are resolved by DEC-002 and DEC-008; each additional physical entity remains gated by its assigned implementation task.

**Implementation boundary:** TASK-012 implemented `Tenant` and `TenantDomain`; TASK-014 implemented identity and authentication; TASK-015 implemented customer profile and consent. These bounded entities do not approve a broader migration sequence. `Tenant` has a unique slug, fictional/demo flag, and UTC creation/update timestamps. `TenantDomain` stores one normalized hostname per row; hostname is globally unique and each row references its owning tenant with a restrictive foreign key.

**Tenant/identity:** Tenant, TenantDomain, TenantSettings, User, AuthIdentity, Session, TenantMembership. **Profile/menu:** CafeProfile, BusinessHour, Asset, GalleryAsset, MenuCategory, MenuItem, MenuItemImage, MenuItemOptionGroup, MenuItemOption. **Customer/loyalty:** CustomerProfile, LoyaltyProgram, LoyaltyRule, LoyaltyAccount, LoyaltyTier, LoyaltyTransaction, Visit, Milestone. **Rewards:** Reward, RewardIssuance, RewardRedemption. **Growth:** Referral, Campaign, CampaignParticipation. **Operations:** AuditLog, IdempotencyRecord.

Tenant-owned tables include tenant_id; tenant-scoped unique constraints for slugs/codes; composite tenant/resource FKs where possible; indexes tenant+created_at/customer/status/category/business_date. Ledger transaction types: earn, redeem, reverse, adjust, expire points; earn/reverse stamps. Immutable rows; correction via compensating record. Money integer minor units + ISO currency. UTC timestamps, tenant-local business_date. Deletion policies preserve ledger/audit.

## TASK-014 physical identity foundation

- `User` is global and contains only an opaque UUID, demo marker and timestamps. `CustomerProfile` is tenant-scoped by the composite membership key and currently permits only an optional display name.
- `AuthIdentity` is global and uniquely constrains `(kind, identifier)`. Email/password identities use normalized lowercase email and an Argon2id hash; phone/OTP identities store normalized E.164 phone and optional verification time, never an OTP value.
- `TenantMembership` scopes a global user to a tenant with a composite primary key `(tenant_id, user_id)`, a minimal `CUSTOMER`/`STAFF` type and an active flag. This is not the future role/permission model.
- `AuthSession` references membership through a composite `(tenant_id, user_id)` foreign key. It stores token and CSRF hashes, expiry and revocation times; deleting a membership cascades its sessions.
- `OtpChallenge` references its tenant and stores purpose, keyed phone/code hashes, expiry, resend time, attempt counters and consumption time. It contains no raw phone number or code.
- `AuthRateLimitBucket` stores HMAC-keyed identifiers, window counters and expiry for database-backed limits; it stores no raw email, phone, IP address or tenant ID in the bucket key.

The identity migration adds database checks for identity-kind/password/identifier shape, session expiry ordering, and OTP attempt/expiry ordering. TASK-015 adds tenant-scoped `customer_profiles` and append-only `customer_consent_events`, each with a composite foreign key to `(tenant_id,user_id)` in `tenant_memberships`. Consent is purpose- and channel-specific, records the exact technical purpose, disclosure-version status, server timestamp and monotonic event sequence, and is protected against update/delete by a database trigger; membership deletion is restricted. Updates serialize on a transaction-scoped advisory lock keyed by tenant, user and purpose; the active membership row is held with `FOR SHARE` through commit. Supported channels are EMAIL, SMS and WHATSAPP for MARKETING_COMMUNICATIONS; unset preferences default to false. The version `pending-owner-approval-v1` explicitly records that no disclosure has owner/privacy approval. It is not approved disclosure text or permission to send messages. Profile fields are limited to nullable display name. The separate `docs/03-architecture/AUTHENTICATION_ARCHITECTURE.md` describes session behavior.

## TASK-016 logical schema proposal (not implemented)

TASK-016 is documentation-only in this branch. It proposes the following future changes; these are not Prisma models or migration approval. Physical migration details belong to TASK-016 implementation or a split migration task. AMB-011 gates new-user enrollment schema/flow; AMB-012 gates retention/deletion/cleanup behavior; AMB-013 gates production invitation delivery; AMB-014 gates production Owner provisioning, multiple-Owner policy and transfer. None blocks independent RBAC and Manager/Staff membership foundation. The corresponding operation remains disabled until its gate closes.

- Replace `TenantMembership.type` (`CUSTOMER`/`STAFF`) with `role` values `CUSTOMER`, `OWNER`, `MANAGER`, `STAFF`, retaining primary key `(tenant_id,user_id)`, active state and composite tenant/user references. Membership role must be non-null and constrained to the enum. Role changes/deactivation revoke `AuthSession` rows in the same transaction. A database constraint/transaction guard must prevent deactivation or demotion of the last active Owner.
- Add tenant-scoped `StaffInvitation` with opaque UUID primary key, tenant ID, normalized email, role restricted to MANAGER/STAFF, token digest, status, issuer user ID, issued/expiry timestamps, delivered/revoked/accepted timestamps, and optional accepted user ID. Unique token digest; composite tenant foreign key; `expires_at > issued_at`; role/status check constraints. A partial unique index allows at most one `PENDING_DELIVERY` or `DELIVERED` row per `(tenant_id, normalized_email)`. Create/resend first locks that tenant/email key and materializes any timestamp-expired active row as `EXPIRED` in the same transaction before insert. Only `DELIVERED` tokens may be accepted. Raw token is never stored. Email retention remains unresolved and must be minimized per approved retention policy.
- Add append-only `AuditEvent` with UUID, tenant ID, event type, occurred timestamp, actor user ID or explicit system actor, opaque invitation ID and/or target tenant membership `(tenant_id,user_id)`, previous/new role and membership state when changed, correlation ID, and minimized structured status transition. Tenant references use composite keys where possible. Actor/target references must not cascade-delete audit; identity anonymization must preserve the event and opaque key per DEC-007/013. Database trigger/permissions reject UPDATE and DELETE. Event payload cannot contain secret/token hashes or unnecessary contact/customer data. Retention is unresolved.
- Existing global `User` and unique `(kind,identifier)` `AuthIdentity` are reused on invitation acceptance. Acceptance MUST NOT create duplicate global identity records. Existing tenant membership is not silently converted/reactivated. A user from a different tenant remains globally identified but tenant-scoped memberships remain isolated.
- Invitation state and audit event are committed atomically. Use row locking plus conditional state update to prevent concurrent acceptance. Active session revocation must be part of the membership role/state transaction.

The final token hash representation, invitation delivery state schema, audit retention, account bootstrap and email policy remain proposed pending SPEC-017 approvals. ADR-011 composite tenant integrity continues to apply. No product-domain tables beyond membership, invitation and audit foundation are introduced by TASK-016.
