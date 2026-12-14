---
document_id: ARC-009
title: Integration Architecture
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Integration Architecture
First release: WhatsApp click-to-chat URL only; identity/OTP provider after evaluation; object storage adapter; email only if needed/approved. Use narrow ports for provider boundaries; do not leak SDK into domain. External calls outside DB transactions. Never claim delivery without provider confirmation. Future POS/payments/WhatsApp Business/billing require separate ADR and owner approval.
