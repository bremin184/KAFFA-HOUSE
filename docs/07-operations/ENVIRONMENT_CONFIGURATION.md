---
document_id: OPS-004
title: Environment Configuration
version: 0.1.0
status: approved
owner: project-owner
last_reviewed: 2026-12-16
---

# Environment Configuration
Use `.env.example` with names/placeholders only: `NODE_ENV`, `APP_BASE_URL`, `DEMO_MODE`, `DEMO_HOSTS`, `DATABASE_URL`, `DIRECT_URL`, `SESSION_SECRET`, `QR_SIGNING_KEY_CURRENT`, `QR_SIGNING_KEY_PREVIOUS`, `OTP_PROVIDER`, `AT_USERNAME`, `AT_API_KEY`, `STORAGE_DRIVER`, `UPLOAD_DIR`, `LOG_LEVEL`. `DATABASE_URL` is the application/runtime connection and may use a pooler; `DIRECT_URL` is the unpooled PostgreSQL connection used by Prisma CLI migration operations. They may be identical for local Compose. The runtime Prisma client helper connects through `DATABASE_URL`; migrations use `DIRECT_URL`. The demo seed is idempotent and refuses production or any database except localhost `kaffa_dev:5432` and isolated `kaffa_test:5433`. Tenant resolution trusts the request `Host` header and persisted host mapping; the app has no trusted-proxy configuration and ignores `X-Forwarded-Host`. Production fails fast on missing secrets. `DEMO_MODE=true` requires `DEMO_HOSTS`; demo customer email/password login is impossible when `DEMO_MODE=false`. Keep preview and production secrets separate. No production `.env` file is committed.
