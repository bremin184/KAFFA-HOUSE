---
document_id: QA-006
title: Test and Demo Data Strategy
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Test and Demo Data Strategy
Separate unit fixtures, integration fixtures and demo seed. No real customer data. Deterministic Kaffa House tenant, profile/menu, licensed assets, demo roles/customers, visits, ledger, referrals, rewards and campaigns. Seed loyalty history through domain rules or verified fixtures. Dashboard values reconcile to records. Clearly label sample data. Reset command is environment-gated and never available in production.

TASK-012 currently seeds only the fictional `Kaffa House` tenant and its configured demo hostnames. Menu, profile, identity, loyalty and operational fixtures remain assigned to later tasks. `npm run db:seed` is restricted to localhost `kaffa_dev` or the tmpfs-backed `kaffa_test`; CI runs it only after applying migrations to its fresh PostgreSQL service.
