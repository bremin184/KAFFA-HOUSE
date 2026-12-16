---
document_id: EXE-006
title: Dependency Map and Traceability
version: 0.1.0
status: approved
owner: project-owner
last_reviewed: 2026-12-16
---

# Dependency Map
M0 decisions → M1 bootstrap/DB/CI → M2 tenant/identity/RBAC → M3 public and M4 customer (with M5 domain contracts) → M5 loyalty engine → M6 staff/owner/analytics → M7 hardening → M8 release.

BR-001/FR-001..003/UX-001..002 → TASK-017..020. BR-002/FR-006..012 → TASK-021..031. BR-003/FR-010 → TASK-029/036. BR-004/FR-015 → TASK-034/037. BR-005/FR-017/NFR-005/ARC-008 → TASK-012..016/038. NFR-001..003 → TASK-008/019/039. NFR-004..009 → TASK-010/026..030/038/040. NFR-010..012 → TASK-019/038..042. Database model references use SPEC-002; tenancy uses SPEC-005; security architecture uses ARC-008. Design references are named document filenames in `docs/02-design/`, not invented DSN IDs.

Test mapping: TEST-001..005 tenant; 006..010 auth; 011..014 menu; 015..021 QR/visit; 022..029 ledger; 030..038 referral/reward/campaign; 039..042 analytics; 043..050 UI/accessibility; 051..055 release/backup.
