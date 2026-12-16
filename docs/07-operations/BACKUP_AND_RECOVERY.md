---
document_id: OPS-007
title: Backup and Recovery
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Backup and Recovery
Provider, frequency, retention, encryption, RPO/RTO require owner approval. Minimum: automated encrypted DB backups, PITR if affordable, restricted access, asset recovery/export plan, monitoring and restore drills. Restore to isolated environment; validate schema, tenant counts, ledger reconciliation and critical records; owner approves cutover; smoke test and incident report. Backup job success is not proof of recoverability.

Schema changes are applied from committed forward migrations. Do not use `migrate reset`, volume removal, or ad-hoc down migrations against production. Production rollback requires a compatible corrective migration or a verified restore under an approved recovery procedure. No production database or backup target is configured yet.
