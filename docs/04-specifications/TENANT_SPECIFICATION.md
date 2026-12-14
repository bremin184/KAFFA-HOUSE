---
document_id: SPEC-005
title: Tenant Specification
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Tenant Specification
Tenant-owned: profile, hours, social, gallery, menu, customer memberships, loyalty, visits, ledger, rewards, referrals, campaigns, staff, analytics and configuration. Resolve verified hostname to tenant. Unknown host returns safe not-found. Trusted context `{tenantId, hostname, actorId?, membershipId?, role?}` created server-side. Demo tenant seeded. Future provisioning transactional and separate from user creation. Composite tenant constraints and two-tenant adversarial tests required. Customer multi-tenant identity model remains proposed.
