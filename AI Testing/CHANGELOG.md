# Changelog — Requirement Updates

This file tracks each round of requirement changes Khoa has requested for the AI Internal Testing Platform, so the coding Claude Code project (and anyone picking this up later) can see what was last asked for and exactly what changed as a result. Newest entry first.

---

## 2026-09-03 — Update 4: Bring-your-own-key AI model configuration + user invites

### What was requested

1. Revisit AI model configuration to expose more settings, and make clear the platform is bring-your-own-key: NIFTIT does not run AI usage on the client's behalf — each Organization brings its own API key and endpoint.
2. Allow adding/inviting new users to the team.

### What changed

- `02-requirements.md` — new section 11 "AI Model Connections (Bring Your Own Key)" (REQ-11.1–11.7) covering the two required connections (Generation, Grading), their fields (provider, endpoint, deployment/model, API version, API key, plus role-specific settings), test-call support, and fail-safe behavior when unconfigured; REQ-9.1/9.4/9.7 and NFR-10 reworded to drop the AI-credit metering concept in favor of "AI usage is never metered by NIFTIT"; REQ-8.4 updated; new REQ-8.6/8.7 for inviting users and managing their role/removal.
- `01-product-brief.md` — Admin persona and pricing section updated to describe BYOK model connections instead of an included AI-credit allowance.
- `03-data-model.md` — `Subscription` entity's AI-credit columns removed; new `ModelConnection` entity (role, provider, endpoint, deployment, api_version, secret_ref, and role-specific settings); `User` entity gains `status` (Invited/Active), `invited_by`, `invited_at`.
- `04-architecture.md` — AI model mentions reworded from a NIFTIT-hosted/metered Azure OpenAI judge+generation model to each Organization's own BYOK Generation/Grading connections; Billing Service description updated to clarify it never meters AI usage; Question Generation Pipeline step 3 rewritten around REQ-11.\*/NFR-10 fail-safe behavior.
- `CLAUDE.md`, `README.md` — tech stack / key-decision summaries updated to match.
- `prototype.html` — `ORG.aiCredits` replaced with `ORG.modelConnections.{generation,grading}`; Billing screen's AI-credit meter removed and replaced with a pointer to Admin's AI Model Configuration; Admin screen rebuilt with a "Team Members" panel (invite, change role, remove) backed by a new `USERS` mock array, and an "AI Model Configuration" section with a full settings form per role (provider, endpoint, deployment/model, API version, API key, temperature/max tokens for Generation, calibration sample rate/judge-timeout outcome for Grading, timeout) plus a "Send Test Call" action for each.

### Notes / assumptions made while updating

- **Repo inconsistency found and flagged, not fixed in this pass**: several docs (`03-data-model.md`, `04-architecture.md`, `CLAUDE.md`) reference `06-database-schema.md` as the canonical physical-schema document, and `CHANGELOG.md`'s Update 3 entry describes creating it, but the file does not currently exist in the repo. Recreating it was out of scope for this request; flagging here so the next session regenerates it (physical schema + ERD) consistent with the entities described in `03-data-model.md`, including the new `ModelConnection` entity and `User.status`.
- Generation and Grading model connections are modeled as exactly one pair per Organization (not per Project), consistent with the existing Subscription/Organization-level scoping used for billing — flag if per-Project model connections are actually wanted instead.
- "Send Test Call" for a model connection does not block Save on failure in this pass (mirrors the same open question already flagged for Target Connections) — left as an open question in `CLAUDE.md`.

---

## 2026-09-03 — Update 3: Deep Azure hosting architecture + dedicated database schema doc

### What was requested

1. Review and recommend, in detail and depth, the full Azure hosting architecture for the web app, API, and database — with particular attention to the requirement that Test Runs are asynchronous — including a Mermaid diagram of the services involved.
2. Split the database out into its own dedicated document, with the physical schema definition and a Mermaid diagram showing the relationships.

### What changed

- `06-database-schema.md` (new) — canonical physical schema: engine/column-type conventions, a full table-by-table definition (columns, types, keys, constraints) for all fourteen entities, a recommended index list, a complete Mermaid ERD with attributes, and migration/seeding notes.
- `03-data-model.md` — trimmed to the conceptual/product-level entity and relationship descriptions; the physical schema and Mermaid ERD were moved out to `06-database-schema.md` (linked from the top and bottom of the doc) instead of maintaining two schemas that could drift.
- `04-architecture.md` — substantially expanded: guiding constraints now call out Azure end-to-end hosting explicitly; new "Azure hosting architecture — deep dive" section covering Compute (App Service for web + API, Durable Functions Premium plan for orchestration, Service Bus for the kickoff queue, with a Container Apps alternative noted and reasoned against), a dedicated "Async test execution design" section explaining the Durable Functions Fan-out/Fan-in pattern and mapping it directly to REQ-5.2/REQ-4.6/REQ-6.5/NFR-3, Data & storage, Networking & security (VNet, Private Endpoints, Front Door, Entra ID/Managed Identity), Identity & access summary table, Observability, CI/CD & environments, and Cost/scaling/DR; added a new detailed Mermaid Azure deployment diagram (resource groups, VNet/subnets, Private Endpoints, Front Door, external dependencies); the Test Run sequence diagram rewritten to show the Service Bus → Durable Functions trigger flow and the bounded-concurrency fan-out/fan-in explicitly; Security notes expanded to reference Private Endpoints and the append-only audit log's database-level enforcement.
- `README.md` — reading order now includes `06-database-schema.md`; key decisions updated with a one-line hosting summary pointing to `04-architecture.md`.
- `CLAUDE.md` — companion doc list split to reflect `03-data-model.md` (conceptual) vs `06-database-schema.md` (physical); tech stack section firmed up from "Durable Functions or a Service-Bus-backed worker" to the concrete decision (Durable Functions Premium plan, Service Bus as the trigger, not an alternative); Phase 0 now points at `06-database-schema.md` for the migration.

### Notes / assumptions made while updating

- Azure Container Apps was seriously considered as the single compute platform for web + API + worker (consistent model, scale-to-zero cost benefit for an internal tool) but Durable Functions was recommended instead specifically because its checkpointed orchestration history is a more direct fit for the fan-out/fan-in + resumable requirement than a hand-rolled worker on Container Apps — flag if the team has a strong existing preference for containers everywhere.
- v1 is scoped as single-region with zone redundancy for HA; multi-region DR (SQL auto-failover groups, Front Door origin failover) is called out as a future enhancement, not built now — flag if NIFTIT's actual DR/RTO/RPO expectations are stricter than that.
- Row-Level Security in SQL for multi-tenancy defense-in-depth was noted as a hardening option, not implemented in v1 (access control is enforced at the application layer via the Entra ID org claim) — flag if a stricter data-isolation guarantee is required.

---

## 2026-09-03 — Update 2: Expected result normalization + additional connection types

### What was requested

1. Normalize how a question's expected result is defined: capture the expected result, exception handling, and rejection parameters explicitly rather than a single free-text field, and design the authoring/editing interface accordingly.
2. Add three more target connection types beyond Azure AI Foundry Model and Copilot Studio Agent: a direct **OpenAI** connection, a direct **Claude (Anthropic)** connection, and a fully **Custom Connection** (generic HTTP webhook).

### What changed

- `03-data-model.md` — `Question`/`BaselineQuestionTemplate` no longer have a single free-text `expected_result` field; replaced with `expected_result_type`, `expected_summary`, `success_criteria_json` (`must_include`/`must_exclude`/`reference_answer`/`match_mode`/`similarity_threshold`), `rejection_criteria_json` (`acceptable_refusal_phrases`/`disallowed_content`), `exception_notes`, and `escalate_on_ambiguous`; ERD updated. `TargetConnectionConfig.connection_type` extended to `AzureFoundryModel` / `CopilotStudioAgent` / `OpenAI` / `Claude` / `Custom`, each with its own `config_json` shape.
- `04-architecture.md` — guiding constraints and Targets diagram updated from two to five connection adapters; added OpenAI, Claude, and Custom Connection integration patterns with example configs alongside the existing Foundry/Copilot Studio ones.
- `02-requirements.md` — section 4 rewritten for five connection types (REQ-4.8–4.10 added for OpenAI/Claude/Custom); expected-result shared conventions in `05-testing-methodologies.md` updated to describe the normalized structure.
- `05-testing-methodologies.md` — "Shared conventions" section rewritten to describe the normalized expected-result fields instead of a single `expected_result`.
- `01-product-brief.md`, `README.md`, `CLAUDE.md` — connection-type mentions updated from "two" to the five v1 adapters.
- `prototype.html` — question data model reworked so every question's `expected` is a structured object (`type`, `summary`, `successCriteria`, `rejectionCriteria`, `exceptionHandling`) instead of a flat string; Author Question / Edit Question form redesigned with conditional sections (Success Criteria always shown, Reference Answer/Match Mode only for Exact-Match/Factual-Answer, Rejection Parameters only for Refusal/Safe-Redirect, Exception Handling always shown with an escalate-on-ambiguous toggle) and chip-style inputs for phrase lists; Question Detail and Result Detail modals render the full structured expected result; added a working Edit flow from Question Detail that reopens the same form pre-filled. Target Connection screen reworked to support five connection types (Azure AI Foundry Model, Copilot Studio Agent, OpenAI, Claude, Custom Connection) with type-specific fields and functional type switching. Buttons restyled with real padding, shadow, and hover/active states (`.btn`/`.btn-sm`) instead of the flat `@apply`-only style.

### Notes / assumptions made while updating

- Custom Connection's `response_extract_path` is modeled as a JSONPath expression, consistent with the pattern already used for Copilot Studio/Foundry response capture in earlier docs — not explicitly specified by Khoa, flag if a different extraction mechanism was intended.
- OpenAI/Claude connections are modeled as always requiring an API key (no Entra ID/OAuth option) since neither exposes an Azure-style managed-identity path; flag if enterprise SSO-style auth to these providers is actually needed.

---

## 2026-08-26 — Update 1: Target connections, baseline questions, M365-only auth, pricing & billing, table UX

### What was requested

1. Narrow target-system integration to two first-class connection types for v1: an Azure AI Foundry model deployment, and a Microsoft Copilot Studio agent — with the connection type selectable per project, and room to add other connection types later.
2. Each methodology should ship with a baseline set of questions authored by the NIFTIT team, so every project has a minimum baseline; the user chooses whether to include that baseline set for each methodology when creating a project.
3. Users select which methodologies to enable when creating a project, and can add/remove methodologies afterward.
4. Authentication is Microsoft 365 (Microsoft Entra ID) only — no other sign-in method.
5. Pricing: Free = 1 project; Standard = 2–100 projects for $500/month (includes some AI credits for question generation); more than 100 projects = custom pricing.
6. Stripe is the payment processor, including for the Free tier (a payment method is required even for the free project).
7. Standard sign-in / sign-out UI, consistent with #4.
8. Every table in the app supports column-header sorting and per-column filtering.

### What changed

- `01-product-brief.md` — vision now names Azure AI Foundry models and Copilot Studio agents as the v1 target systems; added a "Packaging & pricing" section; added Target Connection, Baseline Question, and Organization to the terminology list.
- `02-requirements.md` — section 4 rewritten as "Target Connections" (Azure AI Foundry Model + Copilot Studio Agent adapters, replacing the earlier generic-webhook-only description); section 1 updated for creation-time methodology + baseline-question selection and later add/remove (REQ-1.7–1.9); section 3 extended with the Baseline Question Library (REQ-3.9–3.12); section 8 updated to make Microsoft 365 the sole auth method with standard sign-in/out (REQ-8.1–8.2); new section 9 "Billing & Subscription" (Free/Standard/Custom tiers, Stripe, AI-credit metering, REQ-9.1–9.7); new section 10 "Data Tables — Sorting & Filtering" (REQ-10.1–10.4); NFR list extended with payment security (NFR-9) and billing-metering accuracy (NFR-10).
- `03-data-model.md` — added `Organization` and `Subscription` entities (billing is tenant-level, tied to the signing-in Microsoft 365 tenant, not per user); renamed `TargetEndpointConfig` to `TargetConnectionConfig` with a `connection_type` discriminator (`AzureFoundryModel` / `CopilotStudioAgent`); added `BaselineQuestionTemplate`; `Question.source` now includes `Baseline` plus a `baseline_template_id` provenance link; ERD updated.
- `04-architecture.md` — replaced the generic HTTP-webhook integration pattern with grounded Azure AI Foundry Models inference API and Copilot Studio Direct Line integration patterns (endpoint shapes and auth options, checked against current Microsoft Learn documentation); added a Stripe-backed Billing Service and webhook flow to the component diagram; reinforced Microsoft Entra ID as the only auth path; added a shared sortable/filterable data-grid component to the frontend stack recommendation; added AI-credit metering into the question-generation pipeline description.
- `05-testing-methodologies.md` — added an intro paragraph on the Baseline Question Library, plus two "illustrative baseline questions" per methodology as examples of what the real NIFTIT-curated library should look like (the actual library is maintained in-app by an Admin, per REQ-3.12).
- `CLAUDE.md` — phased plan updated: Phase 0 now includes Stripe customer creation and the shared table component from the start; Phase 1 builds the Foundry adapter then the Copilot Studio adapter (not a generic webhook), enforces creation-time methodology/baseline selection, and enforces the Free-tier payment-method requirement; Phase 2 adds AI-credit metering and the full Stripe subscription lifecycle alongside AI generation/grading; conventions list extended (connection adapters, table component, server-side billing checks, no cardholder data in-app); open questions list updated (Copilot Studio per-agent auth configuration, AI-credit-exhaustion behavior, Custom-tier contracting workflow).
- `README.md` — reading order and key-decisions summary updated to match all of the above; now points here (`CHANGELOG.md`) first.
- `CHANGELOG.md` (this file) — created to track this and all future requirement changes.

### Notes / assumptions made while updating

- Billing and plan limits are modeled at the **Organization** (Microsoft 365 tenant) level, since Microsoft 365 sign-in is inherently tenant-based — not per individual user. This wasn't stated explicitly but follows from auth item #4 above; flag it if project-level or per-user billing was actually intended.
- Azure AI Foundry Model and Copilot Studio Agent integration details (endpoint shapes, Direct Line token flow) were grounded against current Microsoft Learn documentation, but exact per-agent/per-deployment configuration should still be confirmed against the specific Foundry/Copilot Studio environments NIFTIT will test against.
- What happens when an Organization's AI-credit allowance is exhausted mid-period (block generation vs. overage billing) was not specified and is left as an open question in `CLAUDE.md`.
- The exact Custom-tier (100+ projects) sales/contracting process was not specified beyond "an Admin can mark it Custom" — also left as an open question.
