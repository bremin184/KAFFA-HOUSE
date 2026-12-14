---
document_id: SPEC-015
title: Validation and Error Contracts
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Validation and Error Contracts
Zod at external boundaries; validate length, format, enum, range, ownership and cross-field rules. DB constraints final integrity layer. Stable codes: VALIDATION_FAILED, UNAUTHENTICATED, FORBIDDEN, RESOURCE_NOT_FOUND, TENANT_CONTEXT_INVALID, QR_EXPIRED, QR_INVALID, VISIT_ALREADY_RECORDED, REWARD_NOT_AVAILABLE, REWARD_ALREADY_REDEEMED, IDEMPOTENCY_CONFLICT, RATE_LIMITED, INTERNAL_ERROR. Safe messages never reveal tenant existence or raw DB. Same idempotency key/payload returns original result; different payload conflicts.
