---
document_id: SPEC-004
title: Authentication Specification
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Authentication Specification
Customer lifecycle: registration → contact challenge → verify → membership/account → session → profile → logout/revocation → recovery/contact change/deletion. Staff/owner: invite/seed → credential setup → login → tenant membership/role check → session. Normalize phone to E.164. OTP has purpose, expiry, attempts, resend cooldown and rate limits. No OTP logging or user enumeration. Dev adapter cannot run in production. Contact changes require re-verification. Duplicate identity linking and deletion/retention require approved privacy policy. Provider selection blocks production implementation.
