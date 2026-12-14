---
document_id: ARC-003
title: Frontend Architecture
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Frontend Architecture
Use route groups for public/auth/customer/business/staff; route grouping is not security. Public pages are server-rendered/SEO-friendly; client islands for filters, gallery and motion. Customer initial data server-loaded where possible. Camera scanner isolated to browser client boundary; token sent to server only. Owner metrics server-loaded; interactive charts/forms client islands. Server is truth for all loyalty and tenant data. URL state for shareable filters. Route loading/error/not-found states must not leak stack or tenant existence.
