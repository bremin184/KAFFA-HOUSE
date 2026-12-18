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

TASK-016 staff-demo seed credentials are a proposed separate development/test-only configuration. The seed must require `DEMO_MODE=true`, non-production `NODE_ENV`, and the existing localhost database-target guard. No default or hardcoded staff password is permitted. Exact variable names and secret rotation are not approved; see SPEC-017 and AMB-013/014. Production invitation email configuration is also not yet approved or enabled; absent/unavailable delivery fails closed and must never use the console OTP provider as fallback.

During local development only, staff invitation email is captured by the private Mailpit service in `compose.yaml`. Start it with `docker compose up -d mailpit`; the web UI is bound to `127.0.0.1:8025` and does not persist messages. `NODE_ENV=development` selects this fixed loopback sink; test and production runtimes do not select it. Production invitation operations remain disabled under AMB-013, and no public email provider or console fallback is configured. Integration tests inject an in-memory delivery port and never print token-bearing messages.
