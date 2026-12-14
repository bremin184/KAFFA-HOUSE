---
document_id: PRD-004
title: User Journeys
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Journeys
## Visitor: domain → homepage → menu/search/filter → story/experience → hours/location/WhatsApp → optional join. Failure: unknown tenant, missing images, unavailable menu, missing hours; public site remains useful.
## Customer enrolment: join → normalized contact → challenge/verification → terms + separate marketing consent → tenant membership/loyalty account → dashboard/QR. OTP delivery never claimed without provider confirmation. Duplicate identity follows approved linking policy.
## Staff visit: authenticated staff → scan QR → server validates token/tenant/membership → masked confirmation → staff confirms spend → server checks eligibility/idempotency → atomic visit + ledger + milestone/campaign + audit → persisted result. Camera failure uses manual lookup. Offline award is not allowed unless separately approved.
## Referral: share code → registration attribution → pending → first qualifying visit → idempotent two-sided rewards → history.
## Redemption: customer presents reward → staff verifies → backend checks status/expiry → atomic one-time redemption → audit/history.
## Owner: dashboard → update menu/rules/campaign → validate → audit → public data revalidated; historical ledger retains original rule snapshot.
