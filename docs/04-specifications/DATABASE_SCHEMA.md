---
document_id: SPEC-002
title: Database Schema
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Logical Database Schema
This is a logical model, not a final Prisma schema. Resolve identity and currency precision before migration.

**Implementation boundary:** Following TASK-009 authorization, the current Prisma schema remains empty: this document does not authorize product tables by itself. The first `Tenant` and `TenantDomain` tables and their approved physical key strategy belong to TASK-012. Subsequent entity tables belong to their assigned identity, menu, loyalty, and operations tasks. Do not treat the logical list below as an approved migration sequence.

**Tenant/identity:** Tenant, TenantDomain, TenantSettings, User, AuthIdentity, Session, TenantMembership. **Profile/menu:** CafeProfile, BusinessHour, Asset, GalleryAsset, MenuCategory, MenuItem, MenuItemImage, MenuItemOptionGroup, MenuItemOption. **Customer/loyalty:** CustomerProfile, LoyaltyProgram, LoyaltyRule, LoyaltyAccount, LoyaltyTier, LoyaltyTransaction, Visit, Milestone. **Rewards:** Reward, RewardIssuance, RewardRedemption. **Growth:** Referral, Campaign, CampaignParticipation. **Operations:** AuditLog, IdempotencyRecord.

Tenant-owned tables include tenant_id; tenant-scoped unique constraints for slugs/codes; composite tenant/resource FKs where possible; indexes tenant+created_at/customer/status/category/business_date. Ledger transaction types: earn, redeem, reverse, adjust, expire points; earn/reverse stamps. Immutable rows; correction via compensating record. Money integer minor units + ISO currency. UTC timestamps, tenant-local business_date. Deletion policies preserve ledger/audit.
