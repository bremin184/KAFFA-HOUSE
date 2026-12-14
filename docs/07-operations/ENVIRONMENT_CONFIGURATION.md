---
document_id: OPS-004
title: Environment Configuration
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Environment Configuration
Use `.env.example` with names/placeholders only. Expected categories: NODE_ENV, DATABASE_URL, optional DIRECT_URL, auth provider keys, OTP/SMS credentials, storage credentials/bucket, app base URL/allowed hosts, session secrets, rate-limit backend, error monitoring DSN and demo mode/seed controls. Exact names after provider selection. Validate at startup; production fails fast on missing secrets. Demo bypass impossible in production. Separate preview/prod secrets.
