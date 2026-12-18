---
document_id: GOV-004
title: Ambiguity Protocol
version: 0.1.0
status: approved
owner: project-owner
last_reviewed: 2026-12-18
---

# Ambiguity Protocol

A—blocking security/data/major architecture/irreversible/conflicting requirement: stop affected task and seek owner decision. B—material but reversible UX/operations: recommend with trade-offs. C—low-risk conventional detail: decide and record. D—creative within brand: professional judgement without changing identity. Block only dependent work.

## Resolved by owner-approved TASK-000 register

The following decisions are closed by DEC-001..013 in `DECISION_LOG.md` (owner, 2026-12-16). Provider signup, hosting target and secrets remain operational prerequisites, not unresolved policy decisions.

| ID      | Resolution                                                                                                                                  |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| AMB-001 | Staff/owner email+password; customer phone OTP via `OtpProvider`; console dev/test and Africa's Talking credential-gated adapter (DEC-001). |
| AMB-002 | Global `User`; tenant membership, profile and consent are tenant-scoped (DEC-002).                                                          |
| AMB-003 | Host to seeded `TenantDomain`; `DEMO_HOSTS` in production; generic 404; no custom domains v1 (DEC-003).                                     |
| AMB-004 | Versioned `LoyaltyRule`: floor points, minimum spend, 10 stamps, no expiry, configurable tiers (DEC-004).                                   |
| AMB-005 | QR HMAC-SHA256, 60s, purpose-bound, nonce single-use, current+previous keys (DEC-006).                                                      |
| AMB-006 | Separate granular consent; anonymise PII while retaining ledger/audit; demo data pending review (DEC-007/013).                              |
| AMB-007 | Containerised/free-tier hosting; local disk storage; provider/target and backup setup remain H3/H4 (DEC-009/010).                           |
| AMB-008 | Offline awards fail closed; manual phone lookup fallback (DEC-006).                                                                         |
| AMB-009 | Tenant timezone `Africa/Nairobi`; business-day boundary 04:00 (DEC-005).                                                                    |
| AMB-010 | One qualifying visit per customer per business day (DEC-005).                                                                               |

Report format: ID; affected task/requirement; question; impact; classification; options/trade-offs; recommended default; blocked work; independent work; decision owner.

## TASK-016 open decisions

DEC-014..016 resolve the seven-day invitation expiry, restricted Manager matrix, and Owner-only invitation authority. The following material matters remain proposals; do not treat a recommendation in SPEC-017 as owner approval.

| ID      | Affected scope                                     | Question / recommended default                                                                                                                                                                                                                                                                                                                                          | Class | Blocked work                                                                                                    |
| ------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------- |
| AMB-011 | TASK-016 invitation acceptance; SPEC-017           | May a valid invitation token establish a new global email/password identity and membership in one transaction, with a new Argon2id password, or must invitees authenticate through a separately approved registration process first? Recommended: permit token-proven first-use enrollment only after approved password policy and abuse limits.                        | A     | New-user invitation acceptance and account creation                                                             |
| AMB-012 | TASK-016 invitation/audit data; SPEC-002, SPEC-017 | Approve retention/deletion periods and legal basis for invitee email and security audit records. Recommended: minimize invitee email retention after terminal state; retain audit only under an owner/privacy-approved schedule.                                                                                                                                        | A     | Production retention and cleanup behavior                                                                       |
| AMB-013 | TASK-016 production email; SPEC-017                | Approve production provider, sender identity, message content, retry/timeout policy and operational monitoring. Recommended: provider port with no console fallback, fail closed and revoke an invitation on uncertain delivery.                                                                                                                                        | A     | Production invitation delivery; invitation operation stays disabled in production until configured and approved |
| AMB-014 | TASK-016 ownership lifecycle; SPEC-012, SPEC-002   | Decide whether multiple tenant Owners are permitted, how an initial production Owner is provisioned, and whether ownership transfer is supported. Recommended for TASK-016: seed/provision only the initial demo Owner; disallow Owner invitations, Owner role assignment and transfer until a separate owner-approved lifecycle exists; protect the last active Owner. | A     | Production Owner provisioning, multiple-owner changes and ownership transfer                                    |

The remaining technical controls (cryptographic token entropy/hash-only persistence, tenant/email/role binding, transaction serialization, audit append-only protection and deny-by-default authorization) are security requirements in SPEC-012/SPEC-017, not product policy approval. Apply AMB-011..014 only to dependent implementation slices: AMB-011 blocks new-user enrollment; AMB-012 blocks retention/deletion/cleanup behavior; AMB-013 blocks production invitation delivery/operations; AMB-014 blocks production Owner provisioning, multiple-Owner policy and ownership transfer. Independent RBAC and Manager/Staff authorization, plus membership/session lifecycle under an existing authorized Owner, are not blocked by these decisions. See SPEC-017 for the single readiness statement.
