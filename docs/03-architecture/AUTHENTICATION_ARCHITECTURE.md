---
document_id: ARC-007
title: Authentication Architecture
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Authentication Architecture
Customer preferred identity is phone, email optional. Staff/owner require secure session and tenant membership. Provider unresolved. Define registration, normalization to E.164, verification, OTP purpose/expiry/retry/rate limits, login/logout, session rotation/expiry/revocation, recovery, contact change, duplicate linking and deletion. OTP stored hashed or provider reference; never log. Dev bypass unavailable in production. Secure HttpOnly SameSite cookies; avoid localStorage bearer tokens. Authentication does not grant tenant access. Platform admin is separate future role.
