---
document_id: QA-007
title: Acceptance Tests
version: 0.1.0
status: proposed
owner: project-owner
last_reviewed: 2026-12-14
---

# Acceptance Tests

<!-- prettier-ignore -->
| ID | Scenario | Expected result |
|---|---|---|
| TEST-001 | Tenant A reads B menu | No B data |
| TEST-002 | A staff mutates B customer | Rejected, no write |
| TEST-003 | Client supplies tenant ID | Ignored/rejected |
| TEST-004 | A analytics | A records only |
| TEST-005 | Customer accesses other tenant account | Denied |
| TEST-006 | Valid contact verification | Session created |
| TEST-007 | Expired OTP | Rejected |
| TEST-008 | OTP brute force | Rate limited |
| TEST-009 | Revoked session | Protected access denied |
| TEST-010 | Duplicate identity | Approved linking policy |
| TEST-011 | Public menu | Structured menu/prices render |
| TEST-012 | Search/filter | Accessible and tenant scoped |
| TEST-013 | Unavailable item | Correct state |
| TEST-014 | Owner edits menu | Public update after revalidation |
| TEST-015 | Valid QR | Correct membership |
| TEST-016 | Expired QR | Rejected |
| TEST-017 | Forged/wrong-tenant QR | Rejected |
| TEST-018 | QR replay | No duplicate effect |
| TEST-019 | Camera denied | Manual lookup available |
| TEST-020 | Unauthorized visit | Rejected |
| TEST-021 | Concurrent duplicate visit | One visit/award |
| TEST-022 | Qualifying spend | Correct versioned points |
| TEST-023 | Rounding boundary | Deterministic |
| TEST-024 | Stamp threshold | Correct milestone |
| TEST-025 | Visit reversal | Compensating ledger |
| TEST-026 | Rule change | Historical snapshot retained |
| TEST-027 | Same idempotency key/payload | Original result |
| TEST-028 | Same key/different payload | Conflict |
| TEST-029 | Ledger reconciliation | Projection equals ledger sum |
| TEST-030 | Valid referral | Pending attribution |
| TEST-031 | Self-referral | Rejected |
| TEST-032 | Existing customer referral | Policy applied/rejected |
| TEST-033 | Qualified first visit | Rewards once |
| TEST-034 | Reversed qualifying visit | Referral reversal policy |
| TEST-035 | Eligible reward | Available issuance |
| TEST-036 | Double redemption | One success |
| TEST-037 | Expired reward | Rejected |
| TEST-038 | Campaign cap | Further issue blocked |
| TEST-039 | Repeat rate | Numerator/denominator match |
| TEST-040 | Zero denominator | N/A |
| TEST-041 | Reversed visits analytics | Excluded consistently |
| TEST-042 | Demo analytics | Labelled/reconciled |
| TEST-043 | Keyboard navigation | All links operable |
| TEST-044 | Invalid form | Accessible errors |
| TEST-045 | Reduced motion | Content usable |
| TEST-046 | Responsive menu | No clipping/overflow |
| TEST-047 | Missing image | Fallback works |
| TEST-048 | Scanner unavailable | Manual workflow |
| TEST-049 | QR expiry | Clear reissue path |
| TEST-050 | Charts | Text/table alternative |
| TEST-051 | Backup restore | Verified isolated restore |
| TEST-052 | Production smoke | Key journeys operate |
| TEST-053 | Direct protected route | Auth/tenant enforced |
| TEST-054 | Asset rights audit | All published assets rights-recorded |
| TEST-055 | Rollback | Procedure verified |
| TEST-056 | Customer reads/updates own profile | Active customer session; only supported display name changes |
| TEST-057 | Inactive membership accesses account | Denied; no account data returned |
| TEST-058 | Customer consent grant then withdrawal | Both versioned events retained with server timestamps; preference is withdrawn |
| TEST-059 | Consent event is mutated or deleted | Database rejects mutation/deletion |
| TEST-060 | Competing consent grant and withdrawal | Both events commit in serialized sequence; final preference equals latest event |
| TEST-061 | Consent batch transaction fails | No partial consent event remains |
| TEST-062 | Customer substitutes another ID | Other customer's profile is neither read nor changed |
| TEST-063 | Customer session changes tenant host | Other tenant's account request is denied generically |
| TEST-064 | Staff session requests customer API | Denied without customer data |
| TEST-065 | Membership deactivated/reactivated | Session denied while inactive; reactivation does not restore withdrawn consent |
| TEST-066 | Consent disclosure metadata | Purpose and pending approval status are explicit |
| TEST-067 | Owner/Manager/Staff permission matrix | Exact SPEC-012 allow-list applies: Manager includes dashboard/analytics, menu/rule/campaign management, limited profile/masked contact, visit verification and redemption; Owner-only actions are unavailable to other roles; Staff has service lookup/visit/redemption only; unlisted actions deny by default |
| TEST-068 | Manager attempts manual loyalty adjustment, staff invitation/removal, membership activation/deactivation, role change, security setting, ownership transfer or export | Denied server-side; no state change or sensitive data returned |
| TEST-069 | Manager or Staff customer service summary | Both receive only display name when present, opaque tenant membership reference and eligibility; Manager may receive minimum masked contact only for verified service disambiguation; Staff receives no contact; both receive no consent or auth data |
| TEST-070 | Customer or Staff substitutes tenant/user/role/permission in request | Values are rejected/ignored; authorization uses verified host, session and database membership |
| TEST-071 | Inactive membership accesses protected route | Denied generically and all existing tenant-bound sessions are revoked atomically |
| TEST-072 | Owner changes role while sessions exist | Existing sessions are revoked in the same transaction; new role applies only after fresh authentication |
| TEST-073 | Invitation token generated, persisted and logged | Token has at least 256 bits of random entropy; only digest persists; raw token/digest do not enter logs or API responses |
| TEST-074 | Invitation accepted at expiry boundary | `now < expires_at` succeeds if otherwise valid; `now >= expires_at` is rejected generically |
| TEST-075 | Owner resends an invitation | Prior token is immediately invalid; replacement has a fresh seven-day expiry and one-use token |
| TEST-076 | Concurrent duplicate invitation creation | Database invariant allows at most one pending invitation per tenant/normalized email; no duplicate token is delivered |
| TEST-077 | Invitee uses token on another tenant or with a different email | Generic invalid-invitation result; no membership or identity mutation |
| TEST-078 | Two concurrent attempts accept one invitation | Exactly one succeeds and creates one membership plus one accepted audit event |
| TEST-079 | Existing global user accepts invitation | Existing `User`/`AuthIdentity` are reused; no duplicate identity; another tenant's membership is unchanged |
| TEST-080 | Existing active or inactive membership accepts invitation | No implicit role conversion or reactivation; no membership mutation; generic denial |
| TEST-081 | Invitation email provider unavailable or times out | Sanitized retryable error; invitation enters `DELIVERY_FAILED` and is unusable; no console fallback, token leak or false delivery success |
| TEST-082 | Invitation/membership lifecycle audit | Create/deliver/failure/resend/revoke/expire/accept/activate/deactivate/role-change append events atomically; UPDATE/DELETE are rejected |
| TEST-083 | Demo staff seed safety and repeatability | Requires `DEMO_MODE=true`, non-production environment, separate supplied Manager/Staff passwords and approved local/test DB target; failed guards abort before writes; repeated seed creates only fictional Manager/Staff users and memberships, is idempotent, preserves existing hashes and rejects conflicting identities; no Owner/customer data or defaults; demo login remains denied when `DEMO_MODE=false` |
| TEST-084 | Last active Owner is deactivated or demoted | Operation is rejected atomically; at least one active Owner remains |
| TEST-085 | Manager invokes approved operational permissions | Dashboard, aggregate analytics, menu, loyalty-rule and campaign management, verified visit and reward redemption are allowed; every result remains tenant-scoped |
| TEST-086 | Manager customer service contact boundary | Exact service interaction returns only minimally masked email/phone; no unmask route, bulk list, export, consent history or unrelated customer fields |
| TEST-087 | Staff customer contact boundary | Service-only lookup supports the specified interaction without returning email, phone, address or consent history |
| TEST-088 | Owner reads a customer's contact details | Owner can read unmasked email/phone for one customer membership in the current tenant; no address, global identity ID, consent history or unrelated data is returned |
| TEST-089 | Customer contact access scope | Owner cannot bulk export contacts or read contacts linked only to another tenant; Manager remains masked and Staff remains denied |
