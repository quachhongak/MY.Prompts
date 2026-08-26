# Changelog — Requirement Updates

This file tracks each round of requirement changes Khoa has requested for the AI Internal Testing Platform, so the coding Claude Code project (and anyone picking this up later) can see what was last asked for and exactly what changed as a result. Newest entry first.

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
