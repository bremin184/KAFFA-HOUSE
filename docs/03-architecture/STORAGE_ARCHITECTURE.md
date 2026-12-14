---
document_id: ARC-010
title: Storage Architecture
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Storage Architecture
Store images in object storage; DB stores opaque key, provider, dimensions, alt text and rights metadata. Authorize upload by tenant/resource; sniff MIME, size-limit, decode/re-encode where appropriate; random object keys; separate public café assets from private customer files. Deletion handles references/cache. Asset register records rights. Backup metadata and document object storage export/recovery separately.
