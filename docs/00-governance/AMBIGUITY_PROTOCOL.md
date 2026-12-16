---
document_id: GOV-004
title: Ambiguity Protocol
version: 0.1.0
status: approved
owner: project-owner
last_reviewed: 2026-12-16
---

# Ambiguity Protocol
A—blocking security/data/major architecture/irreversible/conflicting requirement: stop affected task and seek owner decision. B—material but reversible UX/operations: recommend with trade-offs. C—low-risk conventional detail: decide and record. D—creative within brand: professional judgement without changing identity. Block only dependent work.

## Resolved by owner-approved TASK-000 register
The following decisions are closed by DEC-001..013 in `DECISION_LOG.md` (owner, 2026-12-16). Provider signup, hosting target and secrets remain operational prerequisites, not unresolved policy decisions.

| ID | Resolution |
|---|---|
| AMB-001 | Staff/owner email+password; customer phone OTP via `OtpProvider`; console dev/test and Africa's Talking credential-gated adapter (DEC-001). |
| AMB-002 | Global `User`; tenant membership, profile and consent are tenant-scoped (DEC-002). |
| AMB-003 | Host to seeded `TenantDomain`; `DEMO_HOSTS` in production; generic 404; no custom domains v1 (DEC-003). |
| AMB-004 | Versioned `LoyaltyRule`: floor points, minimum spend, 10 stamps, no expiry, configurable tiers (DEC-004). |
| AMB-005 | QR HMAC-SHA256, 60s, purpose-bound, nonce single-use, current+previous keys (DEC-006). |
| AMB-006 | Separate granular consent; anonymise PII while retaining ledger/audit; demo data pending review (DEC-007/013). |
| AMB-007 | Containerised/free-tier hosting; local disk storage; provider/target and backup setup remain H3/H4 (DEC-009/010). |
| AMB-008 | Offline awards fail closed; manual phone lookup fallback (DEC-006). |
| AMB-009 | Tenant timezone `Africa/Nairobi`; business-day boundary 04:00 (DEC-005). |
| AMB-010 | One qualifying visit per customer per business day (DEC-005). |

Report format: ID; affected task/requirement; question; impact; classification; options/trade-offs; recommended default; blocked work; independent work; decision owner.
