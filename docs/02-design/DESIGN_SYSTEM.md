---
document_id: DSN-003
title: Design System
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Design System
Define CSS custom properties and Tailwind mapping for brand plus semantic background/surface/text/border/primary/focus/success/warning/danger. Use documented type, spacing, grid, content widths and breakpoints.

Components: buttons, links, forms, select, checkbox, radio, badges, cards, tabs, dialogs, alerts/toasts, tables, pagination, skeletons, empty/error states, menu cards, loyalty progress, QR panel, scan states and chart primitives. Define focus, hover, active, disabled, loading and error states.

Public, customer, staff and owner layouts are distinct compositions sharing primitives. Server Components by default; Client Components only for state/browser interactions. Do not create abstractions without repeated use cases. Use accessible primitives and visual regression screenshots for major routes.
