---
document_id: SPEC-006
title: Menu Specification
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Menu Specification
Menu is structured HTML, not PDF/image. Categories, name, description, KSh price, photo, availability, featured, dietary labels, variations and optional modifiers. Item belongs to one tenant/category; tenant-unique slug; non-negative integer minor-unit price and currency. Owner/Manager create/edit/reorder/feature/change availability/upload image. Changes publish without deployment via cache revalidation. Define category deletion/reassignment, unavailable display, missing image fallback, duplicate slug and empty menu states. Variations do not imply ordering.
