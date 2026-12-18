---
document_id: QA-006
title: Test and Demo Data Strategy
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-18
---

# Test and Demo Data Strategy

Separate unit fixtures, integration fixtures and demo seed. No real customer data. Deterministic Kaffa House tenant, profile/menu, licensed assets, demo roles/customers, visits, ledger, referrals, rewards and campaigns. Seed loyalty history through domain rules or verified fixtures. Dashboard values reconcile to records. Clearly label sample data. Reset command is environment-gated and never available in production.

TASK-012 currently seeds only the fictional `Kaffa House` tenant and its configured demo hostnames. Menu, profile, identity, loyalty and operational fixtures remain assigned to later tasks. `npm run db:seed` is restricted to localhost `kaffa_dev` or the tmpfs-backed `kaffa_test`; CI runs it only after applying migrations to its fresh PostgreSQL service.

On the current `develop` baseline, the seed explicitly rejects production and validates the database target; `DEMO_MODE` currently gates demo authentication. The future TASK-016 staff-account seed must add an explicit `DEMO_MODE=true` precondition while retaining both existing safeguards; it must not infer that the authentication guard protects seed execution.

## TASK-016 fictional staff seed

The seed creates fictional Manager and Staff identities/memberships for the `Kaffa House` demo tenant only. It uses reserved non-deliverable addresses `manager@kaffa-house.invalid` and `staff@kaffa-house.invalid`; it creates no demo Owner, customer identity, real contact detail, or synthetic audit event. Seeded users and the tenant are marked demo data. Identity conflicts, wrong roles or non-demo users cause the transaction to fail without overwriting an existing account. Repeated seed runs are idempotent and do not change passwords, duplicate memberships or add audit history.

Staff-account seeding MUST require all of: `DEMO_MODE=true`, non-production `NODE_ENV`, and the existing database-target guard permitting only localhost `kaffa_dev:5432` or isolated `kaffa_test:5433`. Any failed or missing guard aborts before writes. The seed must not broaden the allowed database target and must never fall back to `DIRECT_URL` or an unknown URL. These protections are independent and cumulative. The demo tenant/domain seed is also protected by the same cumulative guards.

No password or credential may be hardcoded or printed. The seed requires separate environment-supplied development/test passwords `DEMO_STAFF_MANAGER_PASSWORD` and `DEMO_STAFF_PASSWORD`, each 16–1024 characters, hashes them with the existing Argon2id path, and fails before database writes if any is absent or invalid. Values are process-local input, not defaults in `.env.example`, fixtures, CI artifacts or logs; CI generates fresh values per seed invocation. Never reuse production credentials or issue invitations from seed data. Reruns preserve the original hash; credential rotation is a separate explicit local operation and is not performed by seeding. AMB-014 applies to production Owner provisioning and does not block guarded fictional Manager/Staff demo data; AMB-013 applies to production email invitations only.

TASK-016 does not seed customer identities or customer PII. Consent records/disclosures remain out of scope and pending owner/privacy review. No invitation is issued by the seed. This seed does not create Owner memberships or implement production Owner provisioning.
