---
document_id: ARC-006
title: Multi-tenancy Architecture
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Multi-tenancy Architecture
Tenant creation is separate from user creation. Demo tenant is seeded. Future provisioning creates tenant, owner membership, defaults and domain mapping transactionally. Production tenant resolution uses verified hostname/domain mapping; local dev uses fixed configured demo host. Never trust client tenant ID. Trusted TenantContext contains tenant, host, actor, membership and role validated per request. Every tenant query/write scopes context; composite FKs reinforce. Customer global identity with tenant-specific membership is proposed, not approved; profile/consent isolated by default. Custom domains/provisioning are future extension. Test at least two tenants adversarially.
