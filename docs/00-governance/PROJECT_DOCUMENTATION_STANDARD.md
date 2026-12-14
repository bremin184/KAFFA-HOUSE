---
document_id: GOV-003
title: Project Documentation Standard
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Project Documentation Standard
Documents contain metadata, purpose/scope, normative rules, behaviour, failures/edge cases, security/privacy/accessibility implications, acceptance/verification and related docs.

Normative terms: MUST mandatory; MUST NOT prohibited; SHOULD recommended with deviation rationale; MAY optional. IDs: BR, FR, NFR, SEC, UX, DATA, API, ADR, AMB, TASK, TEST and M#. IDs are stable and never recycled.

Every important requirement has ID, actor, preconditions, expected and failure behaviour, business rules, acceptance, task and test mapping. Acceptance should be observable (Given/When/Then). Dates/timezones/currency/units explicit. Traceability index is `docs/05-execution/DEPENDENCY_MAP.md`.
