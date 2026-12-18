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

## TASK-016 physical implementation progress

The RBAC/membership foundation merged in PR #16. The invitation persistence/lifecycle slice is implemented on `feat/TASK-016-staff-invitations` from `develop` at `78ca9ff019c828c6362a024683d91c88be746528`; it remains under review and is not yet merged. The physical details below describe this slice only. AMB-011 blocks new-user enrollment; AMB-012 blocks retention/deletion/anonymization/cleanup; AMB-013 blocks production invitation operations and provider selection; AMB-014 blocks production Owner provisioning, Owner membership creation/removal, multiple-Owner policy and ownership transfer.

- `TenantMembership.role` contains `CUSTOMER`, `OWNER`, `MANAGER` and `STAFF`, retaining `(tenant_id,user_id)`. Existing membership/session authorization is tenant scoped. Existing active Owner authorization is revalidated inside privileged transactions.
- `StaffInvitation` uses an opaque UUID, normalized email, `MANAGER`/`STAFF` role check, unique SHA-256 token digest, status and lifecycle timestamps. It has composite tenant/inviter/accepted-membership foreign keys, a seven-day expiry check and a partial unique index limiting each tenant/email to one `PENDING_DELIVERY` or `DELIVERED` row. Application transactions acquire a keyed tenant/email advisory lock before create/resend/accept; only a delivered, unexpired invitation can be consumed.
- `StaffInvitationAuditEvent` stores minimized lifecycle status transitions with tenant-qualified invitation, related-invitation, actor and target references. Audit payloads do not store email, token or token digest. Database checks constrain status/event transitions; triggers reject UPDATE, DELETE and TRUNCATE. No retention/deletion period or cleanup job is introduced.
- Acceptance reuses an existing global `EMAIL_PASSWORD` identity after validating its existing password and exact invitation email. It creates no `User` or `AuthIdentity`; existing membership in the invitation tenant is rejected without conversion or reactivation. Membership, invitation acceptance, both audit events and a new tenant-bound session are committed atomically. The session token is newly generated and is not the invitation token.
- Production invitation operations are hard-disabled while AMB-013 is open. No production provider or console fallback exists. Local development uses the private, loopback-only Mailpit sink; integration tests inject a private in-memory adapter, and CI does not emit token-bearing mail. New-user enrollment remains disabled under AMB-011. No Owner provisioning, demo staff seed or retention behavior is introduced.

ADR-011 composite tenant integrity continues to apply. TASK-016 introduces only role, invitation and audit foundation entities; product-domain tables remain out of scope.
