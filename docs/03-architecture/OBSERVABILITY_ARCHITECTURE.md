---
document_id: ARC-012
title: Observability Architecture
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Observability Architecture
Structured logs: timestamp, level, environment, correlation ID, operation, safe code. Never log OTP, tokens, cookies, QR payload, secrets or unnecessary PII. Monitor request errors/latency, DB failures, OTP/auth, QR failures, idempotency conflicts, storage and job failures. Business analytics are separate from infra telemetry. Provider/retention unresolved; evaluate privacy and cost.
