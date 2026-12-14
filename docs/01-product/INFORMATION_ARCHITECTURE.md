---
document_id: PRD-005
title: Information Architecture
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Information Architecture
## Public routes
`/`, `/menu`, `/menu/[slug]`, `/our-story`, `/experience`, `/rewards`, `/visit-us`, `/gallery`, `/faq`, `/contact`.
## Customer routes
`/account`, `/account/loyalty`, `/account/transactions`, `/account/visits`, `/account/rewards`, `/account/referrals`, `/account/offers`, `/account/profile`, `/account/settings`.
## Business/staff routes
`/manage`, `/manage/customers`, `/manage/customers/[id]`, `/manage/menu`, `/manage/menu/categories`, `/manage/loyalty`, `/manage/rewards`, `/manage/referrals`, `/manage/campaigns`, `/manage/visits`, `/manage/redemptions`, `/manage/staff`, `/manage/analytics`, `/manage/settings`, `/staff/verify`, `/staff/customers`, `/staff/redemptions`.
Route groups are not security boundaries. Every protected read/write checks session, tenant membership, role and resource ownership. Public, customer, staff and owner navigation must remain distinct.
