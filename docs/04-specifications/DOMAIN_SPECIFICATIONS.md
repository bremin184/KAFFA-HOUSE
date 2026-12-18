---
document_id: SPEC-001
title: Domain Specifications
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-18
---

# Domain Specifications

**Tenancy:** Tenant, TenantDomain, TenantSettings and trusted context. **Identity:** global User/AuthIdentity, tenant membership, session and verification; TASK-016 role and staff invitation contracts are in SPEC-012/SPEC-017. RBAC/membership implementation merged in PR #16; the existing-identity invitation lifecycle is in progress on its task branch. **Customer:** tenant membership/profile and loyalty account. **Cafe profile:** brand, story, hours, address, contact, gallery/social. **Menu:** categories, items, variants/modifiers, price, availability, featured/dietary. **Visits:** staff actor, tenant, QR/manual identity, qualifying amount, policy and idempotency. **Loyalty:** versioned programme/rules, append-only ledger, stamps, tiers. **Rewards:** definitions, issuance, redemption. **Referrals:** code, attribution, qualification and reward trigger. **Campaigns:** lifecycle, eligibility, caps and manual execution. **Analytics:** read-only defined metrics. **Audit:** actor, tenant, action, resource, timestamp, correlation and safe metadata; invitation and membership audit behaviors are implemented in their respective TASK-016 slices; other domain audit remains as specified for its owning task.
