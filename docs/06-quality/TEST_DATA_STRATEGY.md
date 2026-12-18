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

## TASK-016 fictional staff seed proposal

The future seed may create only deterministic fictional demo Owner, Manager and Staff identities/memberships for the `Kaffa House` demo tenant. Use reserved non-deliverable addresses under `.invalid`; never create real customer data, real contact details, or claims of successful external delivery. Mark every seeded `User` and tenant as demo data. Use unique global identities and tenant-scoped memberships with explicit roles; rerunning the seed must upsert the same records and must not duplicate memberships or audit history.

Staff-account seeding MUST require all of: `DEMO_MODE=true`, non-production `NODE_ENV`, and the existing database-target guard permitting only localhost `kaffa_dev:5432` or isolated `kaffa_test:5433`. Any failed or missing guard aborts before writes. The seed must not broaden the allowed database target and must never fall back to `DIRECT_URL` or an unknown URL. These protections are independent and cumulative.

No password or credential may be hardcoded or printed. The proposed seed requires separate environment-supplied development-only passwords for demo Owner, Manager and Staff identities, hashes them with the existing Argon2id path, and fails before database writes if any is absent or violates password policy. Do not use these values in preview/production, reuse production credentials, add defaults to `.env.example`, write secrets to fixtures, CI artifacts or logs, or issue invitations from seed data. The exact environment variable names/configuration and secret rotation process require explicit implementation review; AMB-014 applies to production Owner provisioning and does not block a guarded fictional local/test demo seed, while AMB-013 applies to production email invitations only. Demo seeding creates no synthetic audit events pretending a person performed an operation.

TASK-016 does not seed customer identities or customer PII. Consent records/disclosures remain out of scope and pending owner/privacy review. These are specification requirements only; no seed code is authorized by this document branch.
