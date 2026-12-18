---
document_id: OPS-004
title: Environment Configuration
version: 0.1.0
status: approved
owner: project-owner
last_reviewed: 2026-12-18
---

# Environment Configuration

Use `.env.example` with names/placeholders only: `NODE_ENV`, `APP_BASE_URL`, `DEMO_MODE`, `DEMO_HOSTS`, `DATABASE_URL`, `DIRECT_URL`, `SESSION_SECRET`, `QR_SIGNING_KEY_CURRENT`, `QR_SIGNING_KEY_PREVIOUS`, `OTP_PROVIDER`, `AT_USERNAME`, `AT_API_KEY`, `STORAGE_DRIVER`, `UPLOAD_DIR`, `LOG_LEVEL`. `DATABASE_URL` is the application/runtime connection and may use a pooler; `DIRECT_URL` is the unpooled PostgreSQL connection used by Prisma CLI migration operations. They may be identical for local Compose. The runtime Prisma client helper connects through `DATABASE_URL`; migrations use `DIRECT_URL`. The demo seed is idempotent and refuses production or any database except localhost `kaffa_dev:5432` and isolated `kaffa_test:5433`. Tenant resolution trusts the request `Host` header and persisted host mapping; the app has no trusted-proxy configuration and ignores `X-Forwarded-Host`. Production fails fast on missing secrets. `DEMO_MODE=true` requires `DEMO_HOSTS`; demo customer email/password login is impossible when `DEMO_MODE=false`. Keep preview and production secrets separate. No production `.env` file is committed.

TASK-014 authentication requires a random `SESSION_SECRET` of at least 32 bytes in every environment that serves auth routes. Do not reuse the CI placeholder in deployment. `OTP_PROVIDER=console` is limited to development/test and returns its code only in the development API response; it never logs codes and is rejected in production. `OTP_PROVIDER=africastalking` requires `AT_USERNAME` and `AT_API_KEY`; production must use a real Africa's Talking username, not `sandbox`. Provider credentials and session secrets must be environment secrets. Do not send real customer phone numbers or other customer PII before the DEC-013 privacy review.

TASK-016 Manager/Staff demo seed credentials use `DEMO_STAFF_MANAGER_PASSWORD` and `DEMO_STAFF_PASSWORD` only for local/test seeding. Each must be supplied explicitly and contain 16–1024 characters. No default or hardcoded password is provided. `npm run db:seed` requires `DEMO_MODE=true`, non-production `NODE_ENV`, and the existing localhost `DATABASE_URL` guard; it never falls back to `DIRECT_URL`. Reruns do not change existing demo password hashes. Do not reuse production credentials. The seed creates no Owner account, customer data or invitation.
