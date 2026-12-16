---
document_id: OPS-005
title: Deployment Guide
version: 0.1.0
status: approved
owner: project-owner
last_reviewed: 2026-12-16
---

# Deployment Guide
Build one multi-stage non-root image and run the same image in local and production environments. Production target is selected by the owner in TASK-000 H3; until then deployment is blocked. For Oracle VM, use `compose.prod.yaml` with Caddy, app, migrator and private Postgres volumes; do not publish the database port. For managed targets, run the same image and a separate migration job. Before deploy: approved commit, green CI, secrets configured, backup, reviewed migration compatibility, fictional demo content and privacy gate. Run migrations, deploy, then fail on an unsuccessful `/api/health` smoke check. Record commit, deployment time and observed evidence. Never claim an unobserved deployment. No real PII before privacy review.
