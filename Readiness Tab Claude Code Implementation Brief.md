# Readiness Tab: Claude Code Implementation Brief

Nov 11, 2026 · @Khoa

## 1. Purpose and how to use this brief

Add a new top-level **Readiness** tab to the NIFTIT M365 tenant report that scores how ready and compliant a client tenant is, using only the 13 parquet tables and meta.json the report already loads. The score uses NIFTIT's own model (not CIS or SCuBA) and serves two audiences on the same tab.

| Audience | What they need from the tab |
| --- | --- |
| Client executives | One readiness score and grade, six area scores, the top 5 risks in plain language, and month-over-month change |
| Client IT contacts and NIFTIT consultants | Every check with its value, threshold, affected objects, evidence and remediation steps |

**Instructions for Claude Code**

1. Start in plan mode. Explore the repo and summarize the architecture before writing code: where parquet is loaded, where KPIs are computed, where the existing recommendations rules engine and its rules JSON live, how top-level tabs and sub-tabs are registered, which chart and table components exist, and how Print/PDF works.
2. Reuse, do not duplicate. The report already has a rules engine (rules JSON v1.0 with direction, green and red thresholds, severity weights, status multipliers, health score, grade bands, grade caps and client overrides) and KPI functions behind the SharePoint, Teams and Users tabs. Call those where a readiness check measures the same thing.
3. Follow existing conventions for language, framework, file layout, naming, styling and tests. Where this brief conflicts with an established repo pattern, follow the repo and note the deviation in the PR description.
4. Present the plan (files to add or change, new data outputs, open questions) and wait for approval before implementing.
5. Never hardcode client names, tenant URLs, emails or secrets. All client-specific behavior comes from config.

## 2. Scope

**In scope**

- A new top-level tab named **Readiness**, placed directly after **Recommendations** in the top navigation.
- Five sub-tabs: Summary, Checks, Site exposure, Accounts, Trend (section 9).
- A readiness rules catalog (41 checks across six areas), a metrics module, a scoring module and persisted per-month results for trend.
- A Business view and Technical view toggle on the tab.
- Print/PDF support for the Summary and Checks sub-tabs, plus CSV export of every evidence table.
- Per-client overrides (section 7).

**Out of scope**

- Any new data collection. The collector stays as is.
- Changes to the existing SharePoint, OneDrive, Exchange, Teams and Users tabs, other than extracting shared helpers.
- Mapping to external frameworks such as CIS Microsoft 365 Benchmark or CISA SCuBA.
- Writing anything back to the tenant.

**Not assessed (show on the tab, never score)**

These areas are not in the source data. List them in a "Not assessed" panel so a missing check is never read as a pass.

| Area | Why it matters | Data needed later |
| --- | --- | --- |
| Conditional Access policies | Can enforce MFA even when per-user MFA shows disabled | CA policy export |
| Microsoft Secure Score | Microsoft's own posture benchmark | Secure Score API |
| Last sign-in per account | True dormancy for users and guests | signInActivity on users |
| Sensitivity and retention labels, DLP policies | Core data protection controls | Purview policy and label inventory |
| Exchange Online settings | Forwarding rules, mailbox auditing, shared mailbox sign-in | Exchange inventory |
| OneDrive inventory and sharing settings | Personal storage oversharing | OneDrive site inventory |

## 3. Input data

Every check reads from the existing client-month package: 13 parquet tables plus meta.json. Two time scopes apply, and every check declares one.

- **Snapshot** checks use inventory tables as of `meta.inventory_collected_utc` (sites, lists, site\_people, users, teams, team\_members, channels, admin\_roles, licenses).
- **Period** checks use activity tables for the selected period (events, teams\_daily, teams\_user\_activity, teams\_team\_activity).

| Table | Used for | Key columns |
| --- | --- | --- |
| users | MFA, guests, disabled accounts, licenses | user\_id, upn, mail, enabled, user\_type (Member, Guest), created, licenses (comma-separated SKUs), is\_admin, mfa (disabled, enabled, enforced) |
| admin\_roles | Admin counts, admins without MFA | role, member\_id, member\_type |
| licenses | Seat utilization, trial and viral SKUs | sku, status, purchased, consumed |
| sites | Sharing setting, stale sites, storage, templates | url, collection\_url, is\_root, template, last\_user\_modified, unique\_permissions, storage\_bytes, quota\_mb, sharing |
| lists | Versioning, unique permissions | site\_url, is\_library, hidden, system, versioning, unique\_permissions, irm |
| site\_people | Owners, guests, broad group access | site\_url, name, email, login, is\_group, is\_owner, is\_guest, hidden, groups |
| teams | Owner counts | team\_id, name, owners, members, guests, archived |
| team\_members | Disabled users still in teams | team\_id, user\_id, role |
| teams\_team\_activity | Inactive teams | team\_id, last\_activity |
| teams\_user\_activity | Teams adoption | user, last\_activity, licensed, external |
| events | All period checks | time, operation, category, workload, user, user\_id, user\_type, site\_url, object\_url, target\_name, target\_type, managed\_device, user\_agent, app, communication\_type, modified\_properties, automated |
| meta.json | Client, month, inventory and Teams collection timestamps | client, month, inventory\_collected\_utc, teams\_collected\_utc |

**Normalization and data quality rules (implement once, in a shared helper)**

1. **Identity keys.** Join users to events, admin\_roles and team\_members on user\_id compared as lowercase strings (admin\_roles.member\_id is a string; users.user\_id and events.user\_id are UUIDs).
2. **Claims prefixes.** Normalize SharePoint login and user strings by URL-decoding, lowercasing and stripping claims prefixes such as `i:0#.f|membership|`. Today the same person can appear twice in rankings (once with the prefix, once without).
3. **System and service accounts.** Exclude from people-based checks: the all-zero user\_id, `app@sharepoint`, `SHAREPOINT\system`, user\_type in (Application, System, AgenticApp), and any account in the client override `service_accounts`.
4. **Automated activity.** Period checks exclude rows where `automated = true`, unless a check says otherwise (RDY-DP-09 uses all rows).
5. **site\_people is the User Information List.** A row means the account has touched or been granted something on the site, not that it holds permission. Treat an account or group as **holding permission** only when its `groups` value contains at least one group that is not a system group. System groups: names starting with `Limited Access System Group`, names starting with `SharingLinks.`, and `SharePointHome OrgLinks Viewers`.
6. **Broad groups.** `Everyone` and `Everyone except external users` appear on every site. Count them as broad access only when rule 5 says they hold permission.
7. **Sharing setting inheritance.** `sites.sharing` is set only on site collection roots. Subsites inherit the value of the row whose url equals their collection\_url.
8. **Owner evaluation level.** Evaluate owner checks only on sites that are a collection root or have `unique_permissions = true`. Inheriting subsites take their parent's result and are not counted twice.
9. **managed\_device** is false on every event in the current sample, which suggests a collection gap. Any check using it returns N/A unless the client override `managed_device_reliable = true`.
10. **teams\_team\_activity.team** can be blank. Always join to teams on team\_id and take the name from teams. Rows whose team\_id is not in teams are ignored.
11. **Licensed** means `users.licenses` is non-empty after trimming.
12. **Performance.** events can exceed 400,000 rows per month. Load only the columns a check needs, and compute all period metrics in one pass where the stack allows.

## 4. Scoring model

Each check gets a status, each area gets a score, and the weighted average of area scores is the Readiness Score (0 to 100). Check evaluation, severity weights, status multipliers, grade bands and grade caps reuse the existing recommendations engine unchanged.

**Areas and weights**

| Area | ID prefix | Weight | Question it answers |
| --- | --- | --- | --- |
| Identity & access | RDY-IA | 25% | Are accounts and admins protected? |
| Data protection & sharing | RDY-DP | 25% | Is data overshared or exposed externally? |
| Governance & lifecycle | RDY-GL | 15% | Is every site and team owned, active and controlled? |
| Copilot readiness | RDY-CR | 15% | Would Copilot surface content to the wrong people? |
| Licensing & cost | RDY-LC | 10% | Are licenses assigned efficiently? |
| Adoption | RDY-AD | 10% | Are people using what they pay for? |

**Check status (existing engine)**

- Lower is better: green when value is at or below Green, red when above Red, amber in between.
- Higher is better: green when value is at or above Green, red when below Red, amber in between.
- Green equal to Red means zero tolerance.
- Missing input or a disabling override gives N/A. N/A is excluded from every score and never shown as green.

Severity weights stay Critical 10, High 6, Medium 3, Low 1. Status multipliers stay red 1.0, amber 0.5, green 0.

**Area score**, over evaluated checks in the area:

```latex
\text{area} = 100 \times \left(1 - \frac{\sum \text{weight} \times \text{multiplier}}{\sum \text{weight}}\right)
```

**Readiness Score**, over areas with at least one evaluated check (weights renormalized when an area is fully N/A):

```latex
\text{readiness} = \frac{\sum w_{\text{area}} \times \text{area}}{\sum w_{\text{area}}}
```

Round displayed scores to whole numbers; keep full precision in stored results.

**Grade and readiness label**

| Grade | Score | Label shown to executives |
| --- | --- | --- |
| A | 90 to 100 | Ready |
| B | 75 to 89 | Mostly ready |
| C | 60 to 74 | Needs attention |
| D | Below 60 | At risk |

Grade caps (existing rule): any Critical check in red caps the overall grade at C; two or more Critical checks in red force D. When a cap applies, show the reason under the grade, for example "Capped at C: 1 critical check failing".

**Coverage.** Show "Assessed: X of Y checks" next to the score, where Y counts all enabled checks and X excludes N/A. If coverage is below 70%, show a warning that the score is partial.

**Priority for the risk list.** priority = weight × multiplier, sorted descending; ties break by severity, then area weight, then check ID. The Summary shows the top 5.

## 5. Check catalog

The catalog holds 41 checks. Store it as `readiness-rules.json` next to the existing rules file, using the same schema plus the extra fields below, so the existing evaluator can run it.

| Extra field | Type | Purpose |
| --- | --- | --- |
| area | string | Area ID prefix, for example RDY-IA |
| scope | snapshot or period | Which time window the metric uses |
| requires | string\[\] | Tables the check needs; a missing or empty table gives N/A |
| maps\_to | string or null | Existing rule ID that computes the same metric, so the metric function is reused |
| exec\_text | string | Plain-language message for the Business view (no jargon, no thresholds) |
| it\_action | string | Remediation steps for the Technical view |
| evidence | string | What the drill-down table lists |
| guard | string or null | Client override that changes or disables the check (section 7) |

Thresholds are NIFTIT defaults for 10 to 500 seat tenants. Clients can override any of them. Amber uses the same exec\_text with the badge "Review"; red uses "Action needed". Percent values are 0 to 100.

### Identity & access (RDY-IA, weight 25%)

| ID | Check | Logic | Unit, direction | Green | Red | Severity | Scope |
| --- | --- | --- | --- | --- | --- | --- | --- |
| RDY-IA-01 | MFA coverage | Enabled members (excluding service accounts) with mfa in (enabled, enforced) ÷ enabled members | %, higher | 100 | 90 | Critical | Snapshot |
| RDY-IA-02 | Admins without MFA | Distinct admin\_roles members whose users.mfa = disabled | count, lower | 0 | 0 | Critical | Snapshot |
| RDY-IA-03 | Global Admin count outside 2 to 4 | n = distinct Global Administrator holders; value = 2 − n if n < 2, n − 4 if n > 4, else 0 | count, lower | 0 | 2 | High | Snapshot |
| RDY-IA-04 | Admin role holders | Distinct accounts holding any admin role | count, lower | 5 | 8 | Medium | Snapshot |
| RDY-IA-05 | Disabled accounts still licensed | enabled = false and licensed | count, lower | 0 | 3 | Medium | Snapshot |
| RDY-IA-06 | Disabled accounts with access | Distinct disabled users holding permission in site\_people (rule 5) or listed in team\_members | count, lower | 0 | 3 | Medium | Snapshot |
| RDY-IA-07 | Guest share of accounts | Guest accounts ÷ all accounts | %, lower | 30 | 60 | Medium | Snapshot |
| RDY-IA-08 | Stale guests | Enabled guests created 90+ days before inventory date with no non-automated events and no Teams activity in the period ÷ enabled guests | %, lower | 20 | 50 | High | Period |
| RDY-IA-09 | Activity from unmanaged devices | Events with managed\_device = false ÷ events with managed\_device set | %, lower | 20 | 50 | Medium | Period |

| ID | Executive message (exec\_text) | IT action (it\_action) | Evidence rows | Guard |
| --- | --- | --- | --- | --- |
| RDY-IA-01 | Some staff accounts can be signed into with only a password. | Enforce MFA for all members (Security Defaults or per-user MFA). Confirm whether Conditional Access already covers them. | Members without MFA: name, UPN, department, licensed | ca\_mfa\_all\_users |
| RDY-IA-02 | An administrator account is protected only by a password. | Enforce MFA on every admin role holder today. Consider separate cloud-only admin accounts. | Admin, roles held, MFA state | ca\_mfa\_admins |
| RDY-IA-03 | The number of people with full control of the tenant is outside the safe range. | Keep 2 to 4 Global Admins. Move others to least-privilege roles (SharePoint, Teams, User Administrator). | Global Admins, other roles held | none |
| RDY-IA-04 | More people hold admin rights than a business this size usually needs. | Review each admin role holder and remove roles that are not needed day to day. | Admin, roles held | none |
| RDY-IA-05 | Licenses are being paid for on accounts that are switched off. | Remove licenses from disabled accounts, or convert mailboxes to shared mailboxes. | Account, disabled, SKUs | none |
| RDY-IA-06 | Switched-off accounts still appear in sites or teams. | Remove disabled accounts from SharePoint groups and Teams as part of offboarding. | Account, site or team, group | none |
| RDY-IA-07 | A large share of accounts belong to people outside the company. | Review guest accounts with each business owner and remove those no longer needed. Consider a guest access review process. | Guests: domain, created | none |
| RDY-IA-08 | Many outside guests still have accounts but have not used them this month. | Remove or block guests with no recent activity. Set up a recurring guest review. | Guest, domain, created, last activity seen | none |
| RDY-IA-09 | Company data is being opened on devices the company does not manage. | Review device management (Intune) and consider limiting access from unmanaged devices. | User, platform, app, event count | managed\_device\_reliable (default false gives N/A) |

### Data protection & sharing (RDY-DP, weight 25%)

| ID | Check | Logic | Unit, direction | Green | Red | Severity | Scope |
| --- | --- | --- | --- | --- | --- | --- | --- |
| RDY-DP-01 | Anonymous link activity | Events whose operation starts with AnonymousLink | count, lower | 0 | 0 | High | Period |
| RDY-DP-02 | Collections open to new external users | Collection roots with sharing = External users (or a broader value) ÷ roots with sharing set, excluding approved\_external\_sites | %, lower | 20 | 50 | High | Snapshot |
| RDY-DP-03 | Guest access grants per member | Distinct (object\_url, target\_name) pairs with target\_type = Guest in Sharing or Permissions & groups ÷ enabled members | ratio, lower | 0.25 | 1.0 | Medium | Period |
| RDY-DP-04 | Sites where guests hold permissions | Sites with 1+ guest holding permission (rule 5) ÷ all sites | %, lower | 10 | 30 | Medium | Snapshot |
| RDY-DP-05 | Permission inheritance breaks per member | SharingInheritanceBroken events ÷ enabled members | ratio, lower | 2 | 10 | Medium | Period |
| RDY-DP-06 | Lists and libraries with unique permissions | Non-system, non-hidden lists with unique\_permissions ÷ non-system, non-hidden lists | %, lower | 5 | 15 | Medium | Snapshot |
| RDY-DP-07 | Libraries without versioning | Non-system, non-hidden libraries with versioning = false ÷ those libraries | %, lower | 0 | 5 | High | Snapshot |
| RDY-DP-08 | Version history purges | FileVersionsAllDeleted plus FileVersionTrimmingSettingsChanged events | count, lower | 0 | 10 | Medium | Period |
| RDY-DP-09 | Bulk download or unapproved sync tools | Distinct users with more than 1,000 FileDownloaded or FileSyncDownloadedFull events in one UTC day, or any event whose user\_agent matches the watchlist (rclone, curl, wget, python-requests, Go-http-client, aria2), excluding approved\_bulk\_agents. Uses all rows, including automated | count, lower | 0 | 0 | Critical | Period |
| RDY-DP-10 | Policy violations flagged | MessageEditedHasViolation, ContentSecurityPolicyViolated, and any operation containing Dlp or Violation | count, lower | 0 | 10 | Medium | Period |

| ID | Executive message (exec\_text) | IT action (it\_action) | Evidence rows | Guard |
| --- | --- | --- | --- | --- |
| RDY-DP-01 | Files were shared with links anyone can open, without signing in. | Disable Anyone links at tenant or site level, or set short expiration and view-only defaults. | Item, site, user, time | anonymous\_links\_approved |
| RDY-DP-02 | Many sites let staff invite new outside people. | Limit external sharing to sites approved for it. Set others to Existing guests or Only people in your organization. | Collection, sharing setting, guests present | approved\_external\_sites |
| RDY-DP-03 | Outside guests were given access to company content this month. | Review each grant with the content owner and remove access that is no longer needed. | Item, site, guest, granted by, time | none |
| RDY-DP-04 | Outside guests hold access on many sites. | Review guest membership per site and remove unused guest access. | Site, guest, groups | approved\_external\_sites |
| RDY-DP-05 | Access is often set file by file, which makes it hard to know who can see what. | Share through site groups instead of item-level permissions. Reset inheritance where it is no longer needed. | Item path, site, user, time | none |
| RDY-DP-06 | Many lists and libraries have their own custom access. | Review lists with unique permissions and reset inheritance where possible. | List, site, item count | none |
| RDY-DP-07 | Some document libraries do not keep earlier versions of files. | Turn on versioning for every library (major versions, 100 or more). | Library, site, item count | none |
| RDY-DP-08 | File version history was deleted. | Confirm each purge was intentional and matches the version retention policy. | Item, site, user, operation, time | none |
| RDY-DP-09 | Large amounts of company data were downloaded or copied by a tool the company has not approved. | Confirm the tool and account are a sanctioned backup or migration. If not, revoke sessions and app access and investigate. If sanctioned, add it to approved\_bulk\_agents. | User, user agent or app, day, download count | approved\_bulk\_agents |
| RDY-DP-10 | Security policies flagged content or activity this month. | Review each flagged event and confirm the policy response. | User, operation, site or chat, time | none |

### Governance & lifecycle (RDY-GL, weight 15%)

| ID | Check | Logic | Unit, direction | Green | Red | Severity | Scope |
| --- | --- | --- | --- | --- | --- | --- | --- |
| RDY-GL-01 | Sites with fewer than 2 owners | Evaluation-level sites (rule 8) with fewer than 2 distinct owner people (is\_owner, not a group, not hidden, not a system account) ÷ evaluation-level sites | %, lower | 10 | 30 | High | Snapshot |
| RDY-GL-02 | Teams with fewer than 2 owners | Non-archived teams with owners < 2 ÷ non-archived teams | %, lower | 0 | 20 | High | Snapshot |
| RDY-GL-03 | Stale sites | Sites with last\_user\_modified more than 180 days before inventory date ÷ all sites | %, lower | 15 | 35 | Medium | Snapshot |
| RDY-GL-04 | Inactive teams | Non-archived teams with no last\_activity in the period ÷ non-archived teams | %, lower | 10 | 30 | Low | Period |
| RDY-GL-05 | Collections near quota | Roots where storage\_bytes ÷ (quota\_mb × 1,048,576) > 0.8 | count, lower | 0 | 2 | Medium | Snapshot |
| RDY-GL-06 | Site admin and policy changes | Non-automated SiteCollectionAdminAdded, SiteCollectionAdminRemoved, SiteDeleted, SiteLocksChanged, SharingPolicyChanged, SiteCollectionQuotaModified | count, lower | 5 | 20 | Low | Period |
| RDY-GL-07 | Custom scripts enabled | Events whose modified\_properties contain Name = DenyAddAndCustomizePages and NewValue = Disabled | count, lower | 0 | 0 | High | Period |
| RDY-GL-08 | App permission grants | AppPermissionGrant events not matching approved\_apps | count, lower | 0 | 3 | High | Period |
| RDY-GL-09 | Legacy and classic sites | Sites whose template is in the legacy list (Team site (classic), Project site, Document center, Search center, Personal blog, CMSPUBLISHING#0, BLANKINTERNET#0) ÷ all sites | %, lower | 5 | 15 | Low | Snapshot |

| ID | Executive message (exec\_text) | IT action (it\_action) | Evidence rows | Guard |
| --- | --- | --- | --- | --- |
| RDY-GL-01 | Some sites have no clear owner to answer for who can access them. | Assign at least 2 owners per site, ideally business owners, not only IT. | Site, owners found | none |
| RDY-GL-02 | Some teams depend on a single owner. | Add a second owner to every team. | Team, owner count, members | none |
| RDY-GL-03 | Many sites have not been updated in over 6 months. | Confirm with owners; archive, set read-only or delete unused sites. | Site, last modified, owner | none |
| RDY-GL-04 | Some teams were not used this month. | Confirm whether each team is still needed; archive inactive teams. | Team, last activity, members | none |
| RDY-GL-05 | Some sites are close to their storage limit. | Clean up large files and old versions, or raise the site quota. | Collection, used GB, quota GB, % used | none |
| RDY-GL-06 | Site administrators or sharing policies changed this month. | Confirm each change was planned and approved. | Site, operation, changed by, old and new value, time | none |
| RDY-GL-07 | Custom code was allowed on a site, which weakens built-in protections. | Re-enable the custom script block unless there is an approved, time-boxed need. | Site, changed by, time | none |
| RDY-GL-08 | Third-party apps were given access to company data. | Confirm each app with the business owner; remove unapproved grants. Add approved apps to approved\_apps. | App, permission, granted by, time | approved\_apps |
| RDY-GL-09 | Some sites still use older designs that are harder to secure and maintain. | Plan modernization or retirement of classic and legacy sites. | Site, template, last modified | none |

### Copilot readiness (RDY-CR, weight 15%)

Copilot shows users any content they already have access to, so these checks target oversharing. Always score this area. Also show Copilot seats consumed (from licenses) as context, not as a check.

| ID | Check | Logic | Unit, direction | Green | Red | Severity | Scope |
| --- | --- | --- | --- | --- | --- | --- | --- |
| RDY-CR-01 | Sites open to everyone in the company | Sites where Everyone or Everyone except external users holds permission (rules 5 and 6) ÷ all sites | %, lower | 5 | 20 | High | Snapshot |
| RDY-CR-02 | High-exposure sites | Sites with exposure score 6 or more (section 6) ÷ all sites | %, lower | 5 | 15 | High | Snapshot |
| RDY-CR-03 | Stale sites open to everyone | Sites that fail both the RDY-GL-03 and RDY-CR-01 conditions | count, lower | 0 | 5 | Medium | Snapshot |
| RDY-CR-04 | Organization-wide links created | CompanyLinkCreated events | count, lower | 5 | 20 | Medium | Period |
| RDY-CR-05 | Sites open to guests and everyone | Sites that fail both the RDY-DP-04 and RDY-CR-01 conditions | count, lower | 0 | 5 | Medium | Snapshot |

| ID | Executive message (exec\_text) | IT action (it\_action) | Evidence rows | Guard |
| --- | --- | --- | --- | --- |
| RDY-CR-01 | Many sites can be opened by anyone in the company, so Copilot can surface their content to everyone. | Remove Everyone groups from site permissions; grant access through named groups. | Site, broad group, SharePoint group | none |
| RDY-CR-02 | Several sites combine multiple oversharing risks. | Start cleanup with the highest exposure scores in the Site exposure view. | Site, exposure score, flags | none |
| RDY-CR-03 | Old content is open to everyone and could resurface in Copilot answers. | Archive or restrict stale sites before expanding Copilot. | Site, last modified, broad group | none |
| RDY-CR-04 | Links that work for the whole company were created this month. | Default sharing to Specific people; review organization-wide links on sensitive content. | Item, site, created by, time | none |
| RDY-CR-05 | Some sites are open to both outside guests and the whole company. | Separate external collaboration into dedicated sites with named access. | Site, guests, broad group | none |

### Licensing & cost (RDY-LC, weight 10%)

Paid SKU rules (keep as configurable lists): exclude SKUs with purchased of 10,000 or more; exclude SKUs whose name matches FREE, VIRAL, TRIAL, PREVIEW, INDIVIDUAL, \_DEV, WINDOWS\_STORE, MCOPSTNC or POWER\_BI\_STANDARD (case-insensitive); exclude storage add-ons such as SHAREPOINTSTORAGE.

| ID | Check | Logic | Unit, direction | Green | Red | Severity | Scope |
| --- | --- | --- | --- | --- | --- | --- | --- |
| RDY-LC-01 | Paid seat utilization | Σ consumed ÷ Σ purchased over paid SKUs | %, higher | 90 | 75 | Medium | Snapshot |
| RDY-LC-02 | Unassigned paid seats | Σ (purchased − consumed) over paid SKUs | count, lower | 0 | 3 | Low | Snapshot |
| RDY-LC-03 | Trial, viral and self-service SKUs | SKUs matching VIRAL, TRIAL, PREVIEW, INDIVIDUAL or \_DEV (case-insensitive) with consumed > 0 | count, lower | 0 | 3 | Medium | Snapshot |
| RDY-LC-04 | Licensed members with no activity | Enabled licensed members with no non-automated events and no Teams activity in the period ÷ enabled licensed members | %, lower | 10 | 25 | Medium | Period |

| ID | Executive message (exec\_text) | IT action (it\_action) | Evidence rows | Guard |
| --- | --- | --- | --- | --- |
| RDY-LC-01 | Some paid licenses are not assigned to anyone. | Reassign or reduce unused seats at the next renewal. | SKU, purchased, consumed | none |
| RDY-LC-02 | Paid seats are sitting unused. | Remove or reassign unused seats. | SKU, unassigned seats | none |
| RDY-LC-03 | Staff have signed up for trial or self-service products on their own. | Review each sign-up; block self-service purchase and viral trials if they are not wanted. | SKU, users assigned | none |
| RDY-LC-04 | Some licensed staff did not use Microsoft 365 this month. | Confirm whether each license is still needed. | User, SKUs, last activity seen | none |

### Adoption (RDY-AD, weight 10%)

| ID | Check | Logic | Unit, direction | Green | Red | Severity | Scope |
| --- | --- | --- | --- | --- | --- | --- | --- |
| RDY-AD-01 | Active sites | Sites with 1+ non-automated SharePoint event in the period ÷ all sites | %, higher | 50 | 25 | Low | Period |
| RDY-AD-02 | Teams channel share | Channel messages ÷ all Teams messages (events.communication\_type) | %, higher | 20 | 5 | Low | Period |
| RDY-AD-03 | Teams active users | Non-external teams\_user\_activity users with last\_activity in the period ÷ enabled licensed members | %, higher | 80 | 50 | Low | Period |
| RDY-AD-04 | Meetings per active Teams user | Σ meetings ÷ active Teams users (teams\_user\_activity) | count, higher | 4 | 1 | Low | Period |

| ID | Executive message (exec\_text) | IT action (it\_action) | Evidence rows | Guard |
| --- | --- | --- | --- | --- |
| RDY-AD-01 | Most sites were not used this month. | Consolidate or archive unused sites; promote the sites people should use. | Site, actions, last activity | none |
| RDY-AD-02 | Teams is mostly used for private chat, so team knowledge is hard to find later. | Encourage project conversations in channels; train teams on channel use. | Team, channel messages, chat messages | none |
| RDY-AD-03 | Many licensed staff did not use Teams this month. | Confirm Teams rollout and training; check whether licenses are still needed. | User, last Teams activity | none |
| RDY-AD-04 | Teams meetings are rarely used. | Confirm the meeting platform in use; offer Teams meeting training if needed. | User, meetings, organized | none |

## 6. Site exposure score

Every site gets an exposure score from 0 to 10, the sum of the flags below. It drives RDY-CR-02 and the Site exposure sub-tab, and gives clients a ranked cleanup list before a wider Copilot rollout.

| Flag | Condition | Points |
| --- | --- | --- |
| Broad internal access | Everyone or Everyone except external users holds permission (rules 5 and 6) | 3 |
| Guest access | 1+ guest holds permission (rule 5) | 2 |
| Open to new external users | The site's collection has sharing = External users or broader (rule 7) | 2 |
| Weak ownership | Fewer than 2 owner people (RDY-GL-01 logic, inherited from parent when the site inherits) | 1 |
| Stale | last\_user\_modified more than 180 days before inventory date | 1 |
| Fragmented permissions | 10+ non-system lists with unique permissions, or any SharingLinks.\* group present on the site | 1 |

| Exposure level | Score | Cell color |
| --- | --- | --- |
| High | 6 to 10 | Red |
| Medium | 3 to 5 | Amber |
| Low | 0 to 2 | Neutral gray |

Store the points per flag, not only the total, so the heatmap can show each flag and a client override can change a weight later. Flag points live in readiness-rules.json under `exposure_flags`.

## 7. Client overrides and configuration

Overrides extend the existing per-client override file. Every override is optional; defaults are shown. The Technical view lists active overrides under the score so a reader knows why a check is N/A or adjusted.

| Key | Type | Default | Effect |
| --- | --- | --- | --- |
| readiness.enabled | bool | true | Shows or hides the tab for this client |
| readiness.area\_weights | map | IA 25, DP 25, GL 15, CR 15, LC 10, AD 10 | Replaces area weights; must sum to 100 |
| readiness.thresholds | map of check ID to {green, red} | none | Replaces thresholds for listed checks |
| readiness.disabled\_checks | string\[\] | \[\] | Listed checks become N/A with reason "Disabled for this client" |
| ca\_mfa\_all\_users | bool | false | RDY-IA-01 becomes N/A with reason "MFA enforced by Conditional Access" |
| ca\_mfa\_admins | bool | false | Same for RDY-IA-02 |
| managed\_device\_reliable | bool | false | RDY-IA-09 is evaluated only when true |
| anonymous\_links\_approved | bool | false | RDY-DP-01 thresholds relax to green 10, red 50 |
| approved\_external\_sites | string\[\] (URLs) | \[\] | Excluded from RDY-DP-02 and RDY-DP-04, and the external-sharing flag scores 0 |
| approved\_bulk\_agents | list of {user, user\_agent\_pattern} | \[\] | Matching activity is excluded from RDY-DP-09 (for example a sanctioned rclone backup account) |
| approved\_apps | string\[\] | \[\] | Matching app names or IDs are excluded from RDY-GL-08 |
| service\_accounts | string\[\] (UPNs) | \[\] | Excluded from all people-based checks |
| bulk\_download\_threshold | int | 1000 | Daily download threshold for RDY-DP-09 |
| legacy\_templates | string\[\] | list in RDY-GL-09 | Templates counted as legacy |
| paid\_sku\_exclusions | string\[\] | list in RDY-LC | Patterns excluded from paid SKUs |

Validate the override file on load. An unknown key or a wrong type logs a warning and is ignored; it must not break the report.

## 8. Outputs, persistence and trend

Compute readiness in the same stage that computes the existing recommendations (build time if that is where they run today), and write three outputs into the client-month package so the UI only reads results.

**Processing order**

1. Load the package and the client override file; validate both.
2. Apply the normalization rules in section 3 once.
3. Compute every metric value, plus its evidence rows, for the selected period and the inventory snapshot.
4. Evaluate statuses with the existing engine and readiness-rules.json.
5. Compute site exposure scores, area scores, Readiness Score, grade, caps and coverage.
6. Write the outputs below and append the summary to the client's history.

**readiness\_checks** (one row per check)

| Column | Type | Notes |
| --- | --- | --- |
| client, month | string | From meta.json |
| check\_id, area | string | For example RDY-IA-01, RDY-IA |
| value | float or null | Null when N/A |
| unit | string | %, count or ratio |
| status | string | green, amber, red or na |
| na\_reason | string or null | Missing data, override name or disabled |
| severity, weight, priority | string, int, float | priority = weight × multiplier |
| affected\_count | int | Rows in the evidence table |
| evidence\_ref | string | Key to the evidence rows (separate table or file, following repo patterns) |
| thresholds\_used | json | Green and red after overrides |

**readiness\_site\_exposure** (one row per site): site\_url, title, collection\_url, one column per flag with its points, exposure\_score, exposure\_level.

**readiness\_summary** (one record per client-month): readiness\_score, grade, label, cap\_reason, coverage\_assessed, coverage\_total, area scores, counts by status, rules\_version, built\_utc, inventory\_as\_of, period\_from, period\_to.

**History and trend**

- Keep one readiness\_summary and one readiness\_checks set per client-month. Never overwrite a past month unless the build is rerun for that month.
- Trend compares the current month with the previous stored month. A check is **Improved** when its status moves toward green, **Worsened** when it moves toward red, and **Persistent** when it is red for 3 or more consecutive months.
- If the rules version or any threshold changed between months, mark the comparison with "Rules changed" so a score change is not misread as tenant change.
- With fewer than 2 stored months, the Trend sub-tab shows an empty state: "Trend appears after two monthly reports."

## 9. UI specification

The Readiness tab uses the report's existing layout, components and NIFTIT styling: signal red #E41513 accents, near-black #212529, body text #161616, light gray #F4F4F4 cards, square corners, outline icons, no italics. Reuse the existing KPI card, bar chart, table, badge and filter components; add new components only where none exists.

**Navigation**

- Top-level tab **Readiness**, after Recommendations.
- Sub-tabs, styled like the SharePoint sub-tabs: **Summary**, **Checks**, **Site exposure**, **Accounts**, **Trend**.
- A segmented control at the right of the sub-tab row: **Business view** (default) and **Technical view**. Remember the choice per browser session.

**Filters**

- Show only the Period control. Site, User, Action type and Search filters are hidden on this tab, because readiness is tenant-wide.
- Under the filter row, show two labels: "Activity period: \<from> to \<to>" and "Inventory as of \<date>".
- The "Include automated activity" checkbox is hidden; readiness rules decide this per check.

**Summary sub-tab**

1. **Hero row.** Left: a hexagon gauge (matching the logo motif) with the score in large type, the grade letter and the readiness label, plus the change since last month (for example "+4 since Sep 2026") and the cap reason if any. Right: "Assessed: X of Y checks" and the counts of red, amber and green checks.
2. **Area tiles.** Six tiles in a 3 × 2 grid: area name, score, a thin horizontal bar filled to the score, and red, amber and green counts. Tile border color follows the area grade. Clicking a tile opens Checks filtered to that area.
3. **Top 5 risks.** Ranked by priority. Each row: severity chip, check name, exec\_text (Business view) or it\_action plus value vs threshold (Technical view), affected count, and target fix window from the severity SLA. Clicking opens the check in Checks.
4. **Status by area.** A horizontal stacked bar per area (red, amber, green, N/A).
5. **Copilot context.** One line: Copilot seats consumed, high-exposure sites count, sites open to everyone count.
6. **Not assessed.** A collapsed panel listing the data gaps in section 2.

**Checks sub-tab**

- Filters: Area, Severity, Status, text search.
- Table columns: Status badge, ID, Check, Area, Severity, Current value, Target (green), Red threshold, Affected, Fix within, Trend arrow. Business view hides ID, thresholds and formula and shows exec\_text in place of the check logic.
- Default sort: priority descending, then N/A rows last.
- Row expand: exec\_text, it\_action, the logic in plain words, any active override, and the evidence table with CSV export.

**Site exposure sub-tab**

- Heatmap table: one row per site, sorted by exposure\_score descending. Columns: Site (title and path), one column per flag showing points (blank when 0), Exposure score, Level.
- Cell shading: flag cells red tint when the flag is set; Level uses the colors in section 6.
- Filters: Level, collection, flag. KPI cards above: High, Medium, Low counts.
- Clicking a site opens a side panel with its flags explained in plain words and the matching evidence rows.

**Accounts sub-tab**

- Identity matrix: one row per account. Columns: Name, UPN, Type (Member or Guest), Enabled, MFA, Admin roles, Licensed, Active in period, Last activity seen, Created, Issues (chips naming each failing check).
- Toggle "Show only accounts with issues" (on by default).
- KPI cards: Members without MFA, Admins without MFA, Stale guests, Disabled with licenses.
- "Last activity seen" is the latest of events.time and teams\_user\_activity.last\_activity. Label it clearly as activity-based, not sign-in based.

**Trend sub-tab**

- Line chart of Readiness Score and the six area scores by month.
- Table of status changes since last month: check, previous status, current status, label (Improved, Worsened, Persistent).
- Empty state as described in section 8.

**Print/PDF**

- Print includes the Summary sub-tab, then the Checks table in the current view, with red and amber checks expanded and green rows collapsed.
- Page header shows client, period, inventory date and "Prepared by NIFTIT", matching the existing footer.
- Add a print option "Mask account names" that replaces names and UPNs with initials and domain in evidence and in the Accounts sub-tab, for reports shared outside the client's IT team.

**States and accessibility**

- Loading, empty and error states match existing tabs.
- Status is never shown by color alone: every badge carries its text label (Action needed, Review, All good, Not assessed).
- All charts get a text alternative (title plus a one-line summary) and keyboard focus for interactive bars and rows.

## 10. Implementation plan

Work in small, reviewable steps, each ending with passing tests. Adapt names and paths to the repo's conventions.

1. **Discovery (no code).** Map the data loader, KPI functions, rules engine, rules JSON, override file, tab registry, chart and table components, and Print/PDF. List every existing rule whose metric matches a readiness check and plan `maps_to` links. Present the plan and open questions.
2. **Shared helpers.** Extract or add the normalization helpers from section 3 (identity keys, claims prefixes, system accounts, permission-holding test, broad groups, sharing inheritance, owner evaluation level). Existing tabs should use them too where it fixes known issues, such as the duplicate user with a claims prefix.
3. **Rules catalog.** Add readiness-rules.json (version 1.0) with the 41 checks, area weights, exposure flags, legacy template list and paid SKU exclusions. Add a schema test.
4. **Metrics module.** One pure function per check: input is the normalized package plus overrides, output is value, affected rows and na\_reason. Reuse mapped metric functions.
5. **Scoring module.** Status evaluation (existing engine), area scores, Readiness Score with renormalized weights, grade, caps, coverage, priority ranking, site exposure scores.
6. **Outputs and history.** Write readiness\_checks, readiness\_site\_exposure and readiness\_summary; add history storage and the trend comparison.
7. **Overrides.** Extend the override file schema and validation (section 7).
8. **UI.** Register the tab and sub-tabs; build Summary, Checks, Site exposure, Accounts, Trend; add the Business and Technical view toggle; wire Print/PDF and CSV export.
9. **Docs.** Update the product documentation and developer guide with the Readiness tab, check catalog and override keys. Add a CHANGELOG entry.

**Guardrails**

- No new external dependencies unless the repo has no equivalent; justify any addition in the PR.
- No tenant data, client names, emails or URLs in code, tests or fixtures other than the anonymized fixtures in section 11.
- Keep person-level data out of logs.
- Keep rule text, thresholds and weights in JSON, never inline in code, so NIFTIT can tune them without a release.

## 11. Testing, validation and acceptance

With default thresholds and no overrides, the NIFTIT October 2026 package should score **35 (grade D, At risk)**, with the cap reason "2 critical checks failing" (RDY-IA-01 and RDY-DP-09). Use the values below as the integration check; small differences are acceptable only when caused by a documented normalization choice.

**Unit tests**

- One synthetic, anonymized fixture per check covering green, amber, red and N/A, including boundary values equal to Green and Red.
- Normalization helpers: claims prefixes, system accounts, permission-holding test with system groups, sharing inheritance, owner evaluation level.
- Scoring: area score, renormalized weights when an area is fully N/A, grade bands, both grade caps, coverage warning under 70%, priority tie-breaks.
- Overrides: each key in section 7, plus an invalid override file that logs a warning and still renders.
- Trend: Improved, Worsened, Persistent and "Rules changed" cases.

**Integration reference values (October 2026 NIFTIT package, defaults, no overrides)**

| Check | Expected value | Expected status |
| --- | --- | --- |
| RDY-IA-01 MFA coverage | 28.9% (13 of 45 enabled members) | Red |
| RDY-IA-02 Admins without MFA | 0 | Green |
| RDY-IA-03 Global Admin count outside 2 to 4 | 0 (3 Global Admins) | Green |
| RDY-IA-04 Admin role holders | 4 | Green |
| RDY-IA-05 Disabled accounts still licensed | 1 | Amber |
| RDY-IA-06 Disabled accounts with access | 0 | Green |
| RDY-IA-07 Guest share of accounts | 55.4% | Amber |
| RDY-IA-08 Stale guests | 46.8% (29 of 62) | Amber |
| RDY-IA-09 Unmanaged devices | N/A (managed\_device\_reliable false) | N/A |
| RDY-DP-01 Anonymous link activity | 0 | Green |
| RDY-DP-02 Collections open to new external users | 56.4% (31 of 55) | Red |
| RDY-DP-03 Guest grants per member | 0.71 | Amber |
| RDY-DP-04 Sites where guests hold permissions | 61.4% (102 sites) | Red |
| RDY-DP-05 Inheritance breaks per member | 18.73 | Red |
| RDY-DP-06 Lists with unique permissions | 9.0% | Amber |
| RDY-DP-07 Libraries without versioning | 3.3% (18 of 544) | Amber |
| RDY-DP-08 Version history purges | 285 | Red |
| RDY-DP-09 Bulk download or unapproved tools | 1 | Red |
| RDY-DP-10 Policy violations | 30 | Red |
| RDY-GL-01 Sites with fewer than 2 owners | 60.6% (40 of 66 evaluation-level sites) | Red |
| RDY-GL-02 Teams with fewer than 2 owners | 60.0% | Red |
| RDY-GL-03 Stale sites | 68.7% (114 sites) | Red |
| RDY-GL-04 Inactive teams | 60.0% | Red |
| RDY-GL-05 Collections near quota | 0 | Green |
| RDY-GL-06 Site admin and policy changes | 30 | Red |
| RDY-GL-07 Custom scripts enabled | 1 | Red |
| RDY-GL-08 App permission grants | 8 | Red |
| RDY-GL-09 Legacy and classic sites | 7.2% (12 sites) | Amber |
| RDY-CR-01 Sites open to everyone | 53.6% (89 sites) | Red |
| RDY-CR-02 High-exposure sites | 66.3% (110 sites) | Red |
| RDY-CR-03 Stale sites open to everyone | 64 | Red |
| RDY-CR-04 Organization-wide links created | 13 | Amber |
| RDY-CR-05 Sites open to guests and everyone | 76 | Red |
| RDY-LC-01 Paid seat utilization | 95.5% (21 of 22) | Green |
| RDY-LC-02 Unassigned paid seats | 1 | Amber |
| RDY-LC-03 Trial, viral and self-service SKUs | 8 | Red |
| RDY-LC-04 Licensed members with no activity | 20.0% (4 of 20) | Amber |
| RDY-AD-01 Active sites | 43.4% (72 of 166) | Amber |
| RDY-AD-02 Teams channel share | 1.3% | Red |
| RDY-AD-03 Teams active users | 60.0% (12 of 20) | Amber |
| RDY-AD-04 Meetings per active Teams user | 21.7 | Green |

| Area | Expected score |
| --- | --- |
| Identity & access | 63.6 |
| Data protection & sharing | 26.1 |
| Governance & lifecycle | 10.6 |
| Copilot readiness | 7.1 |
| Licensing & cost | 50.0 |
| Adoption | 50.0 |
| Readiness Score | 35.1, grade D |

Site exposure levels for the same package: High 110, Medium 37, Low 19.

**Acceptance criteria**

- [ ] Readiness tab appears after Recommendations for clients with readiness.enabled true and is hidden otherwise.
- [ ] All 41 checks evaluate from readiness-rules.json; changing a threshold in JSON changes the result without a code change.
- [ ] Integration values above match, or each difference is explained in the PR.
- [ ] N/A checks never count as green and appear with a reason; the Not assessed panel lists the section 2 gaps.
- [ ] Grade caps and coverage warning display correctly.
- [ ] Business view shows no thresholds, formulas or check IDs; Technical view shows all of them plus active overrides.
- [ ] Every check row expands to an evidence table with CSV export.
- [ ] Site exposure heatmap, Accounts matrix and Trend (including its empty state) work with the Period filter.
- [ ] Print/PDF renders Summary plus Checks on letter size with the NIFTIT header and footer, and the Mask account names option works.
- [ ] Existing tabs and the existing recommendations engine behave exactly as before (regression tests pass).
- [ ] No client data, names, emails or secrets in code, tests or logs.
