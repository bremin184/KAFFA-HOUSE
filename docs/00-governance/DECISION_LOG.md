---
document_id: GOV-005
title: Decision Log
version: 0.1.0
status: approved
owner: project-owner
last_reviewed: 2026-12-18
---

# Decision Log

## Owner-approved bootstrap decisions (2026-12-16)

TASK-000 EXE-001 is the authority for the following decisions. They close TASK-001..006 and supersede conflicting proposed entries below. No real customer PII is allowed before the owner privacy review.

| ID      | Decision                                                                                                                                                                                                                                                                                                        | Status                       |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| DEC-001 | Staff/owner email + password with argon2id and DB sessions; customer phone OTP via `OtpProvider`; console adapter only in dev/test, Africa's Talking adapter behind credentials; demo customer email/password only with `DEMO_MODE=true`, with no bypass when false.                                            | Approved (owner, 2026-12-16) |
| DEC-002 | Global `User`, tenant-scoped `TenantMembership`, profile and consent.                                                                                                                                                                                                                                           | Approved (owner, 2026-12-16) |
| DEC-003 | Resolve tenant from `Host`/`TenantDomain`; dev host `kaffa.localhost:3000`; production hosts from `DEMO_HOSTS`; unknown host generic 404; no custom-domain lifecycle in v1.                                                                                                                                     | Approved (owner, 2026-12-16) |
| DEC-004 | One point per KSh 100 qualifying spend, floor; minimum KSh 100; 10 stamps per reward; no point expiry in v1; Regular/Gold/VIP lifetime verified visit thresholds 0/10/30 as owner-editable versioned `LoyaltyRule` configuration.                                                                               | Approved (owner, 2026-12-16) |
| DEC-005 | `Africa/Nairobi`; business day starts 04:00; at most one qualifying visit per customer per business day.                                                                                                                                                                                                        | Approved (owner, 2026-12-16) |
| DEC-006 | QR HMAC-SHA256, 60-second TTL, binds tenant/membership/purpose, single-use nonce, key ID and current+previous key rotation; fail closed offline; manual phone lookup fallback.                                                                                                                                  | Approved (owner, 2026-12-16) |
| DEC-007 | Granular, versioned, timestamped, revocable marketing consent; deletion anonymises PII while retaining ledger/audit; proposed 24-month inactivity retention; demo data only pending privacy review.                                                                                                             | Approved (owner, 2026-12-16) |
| DEC-008 | KES in integer minor units, shown as whole shillings; ISO currency on money rows.                                                                                                                                                                                                                               | Approved (owner, 2026-12-16) |
| DEC-009 | Containerised hosting; free tier only; target choice remains H3.                                                                                                                                                                                                                                                | Approved (owner, 2026-12-16) |
| DEC-010 | PostgreSQL-table rate limiting; `StoragePort` with mounted-volume `LocalDiskStorage` first; Cloudinary deferred.                                                                                                                                                                                                | Approved (owner, 2026-12-16) |
| DEC-011 | About 20 invented-price demo menu items, generated placeholder imagery, all flagged `isDemo`; no origin/allergen/award claims.                                                                                                                                                                                  | Approved (owner, 2026-12-16) |
| DEC-012 | `main` production, `develop` integration, task branches from `develop`; milestones are GitHub milestones/tags, not branches.                                                                                                                                                                                    | Approved (owner, 2026-12-16) |
| DEC-013 | No real PII until owner privacy review against Kenya's Data Protection Act.                                                                                                                                                                                                                                     | Approved (owner, 2026-12-16) |
| DEC-014 | Staff invitations expire seven days from issuance; acceptance is invalid at or after `expires_at`.                                                                                                                                                                                                              | Approved (owner, 2026-12-18) |
| DEC-015 | Approve the restricted Manager permission matrix in SPEC-012: only its explicit operational allow-list applies; Managers cannot invite/remove staff, change roles, access unrestricted customer PII, export customer records, change security settings, or transfer ownership. Unlisted permissions are denied. | Approved (owner, 2026-12-18) |
| DEC-016 | Only an active Owner may issue, resend or revoke staff invitations; Managers cannot invite. Invitations are for Manager/Staff roles only under SPEC-017.                                                                                                                                                        | Approved (owner, 2026-12-18) |

ADR-011..018 and AMB-001..010 are approved by this register as applicable. DEC-014..016 record the TASK-016 owner decisions stated on 2026-12-18; they do not approve the remaining proposed invitation bootstrap, production email operations or data-retention policy in AMB-011..014. ADR-011 is shared DB with tenant rows and composite FKs; RLS evaluation is deferred. Hosting target and account completion remain H3 human prerequisites; approval of containerised hosting does not assert a deployed provider.

DEC-015's exact positive Manager permissions and field-level customer boundaries are enumerated in SPEC-012, including visit verification, reward redemption and context-limited masked contact. The Owner's separate record-specific unmasked email/phone permission is also explicit there. The specification preserves Owner-only prohibitions, denies exports and retains deny-by-default behavior.

## Earlier decision register

| ID      | Decision                                                                        | Status                                               |
| ------- | ------------------------------------------------------------------------------- | ---------------------------------------------------- |
| ADR-001 | White-label multi-tenant SaaS; Kaffa House is one demo tenant                   | Approved                                             |
| ADR-002 | Public, customer, business/staff experiences                                    | Approved                                             |
| ADR-003 | Responsive web; no PWA-first/native requirement                                 | Approved                                             |
| ADR-004 | Staff scans customer QR and confirms visit/spend                                | Approved                                             |
| ADR-005 | Combined loyalty model                                                          | Approved                                             |
| ADR-006 | WhatsApp click-to-chat only                                                     | Approved                                             |
| ADR-007 | No ordering/payments/delivery/POS in first release                              | Approved                                             |
| ADR-008 | Tenant-aware modular monolith                                                   | Approved                                             |
| ADR-009 | Next.js/TS/Tailwind/Motion/Postgres/Prisma/Zod/Vitest/Playwright direction      | Approved direction                                   |
| ADR-010 | Kaffa House selected as the fictional demonstration-tenant name                 | User-selected for this demo; legal clearance pending |
| ADR-020 | Editorial coffee-house identity, logo direction and palette                     | Proposed; owner review required                      |
| ADR-011 | Shared DB, tenant rows and composite FKs; RLS evaluation deferred               | Approved by DEC-001..013, owner 2026-12-16           |
| ADR-012 | Global identity with tenant-specific memberships                                | Approved by DEC-002, owner 2026-12-16                |
| ADR-013 | One qualifying visit/customer/local business day, 04:00 Africa/Nairobi boundary | Approved by DEC-005, owner 2026-12-16                |
| ADR-014 | 1 point/KSh100 floor, minimum KSh100, 10 stamps, configurable tiers             | Approved by DEC-004, owner 2026-12-16                |
| ADR-015 | Staff password auth; customer phone OTP through provider port                   | Approved by DEC-001, owner 2026-12-16                |
| ADR-016 | 60s signed, single-use QR; current+previous keys; offline fail-closed           | Approved by DEC-006, owner 2026-12-16                |
| ADR-017 | Granular consent, anonymisation, proposed retention and privacy gate            | Approved by DEC-007/013, owner 2026-12-16            |
| ADR-018 | Containerised hosting; free tier; provider target still H3                      | Approved by DEC-009, owner 2026-12-16                |

Only Approved rows bind. Proposed values cannot become customer promises or irreversible data contracts without approval.
