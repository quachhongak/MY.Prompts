# Data Model

This document describes the entities and relationships at a product/conceptual level. For the physical database schema (exact column types, keys, constraints, indexes) and the canonical entity-relationship diagram, see `06-database-schema.md`.

## Entities

- **Organization** — id, name, m365_tenant_id, created_at. The Microsoft 365 tenant that signs in; owns Users, Projects, the Subscription, and its two AI Model Connections.
- **Subscription** — id, organization_id, plan_tier (Free / Standard / Custom), project_limit, stripe_customer_id, stripe_subscription_id, status (active/past_due/canceled), current_period_start, current_period_end, created_at, updated_at. Carries no AI-usage metering — AI Model Connections (below) are configured and paid for by the Organization directly with its own provider, independent of plan tier (REQ-9.4, REQ-11.\*).
- **ModelConnection** — id, organization_id, role (`Generation` / `Grading`), provider (`AzureOpenAI` / `OpenAI` / `Claude` / `Custom`), endpoint, deployment, api_version (nullable, Azure OpenAI only), secret_ref, temperature (nullable, Generation only), max_tokens (nullable, Generation only), calibration_sample_rate (nullable, Grading only), timeout_outcome (nullable, Grading only — `Fail` / `Needs-Human-Review`), timeout_ms, created_at, updated_at. Bring-your-own-key: the Organization always supplies its own API key/endpoint for both roles; NIFTIT never processes AI usage on its behalf (REQ-11.\*).
- **User** — id, organization_id, name, email, role, entra_id_object_id (nullable until first sign-in), status (`Invited` / `Active`), invited_by, invited_at, created_at. An Admin can invite a new User by email/role (REQ-8.6); status flips from Invited to Active on that person's first Microsoft 365 sign-in.
- **Project** — id, organization_id, name, description, status, owner_id, created_at, updated_at.
- **BriefVersion** — id, project_id, version_no, content_markdown, hard_constraints, created_by, created_at.
- **TargetConnectionConfig** — id, project_id, connection_type (`AzureFoundryModel` / `CopilotStudioAgent` / `OpenAI` / `Claude` / `Custom`), auth_type, secret_ref, config_json (type-specific fields — see below), timeout_ms, retry_count, created_at, updated_at.
  - `AzureFoundryModel` config_json: `{ endpoint, deployment_name, api_version, model_params }`
  - `CopilotStudioAgent` config_json: `{ token_endpoint, uses_entra_auth, entra_app_client_id }`
  - `OpenAI` config_json: `{ api_base_url, model, organization_id }`
  - `Claude` config_json: `{ api_base_url, model, anthropic_version }`
  - `Custom` config_json: `{ request_url, http_method, headers_json, request_body_template, response_extract_path }` — a generic HTTP webhook adapter for any target not covered by the other four types; `request_body_template` supports a `{{question}}` placeholder and `response_extract_path` is a JSONPath expression used to pull the reply out of the raw response.
- **Methodology** — id, key (jailbreaking / red_teaming / prompt_injection_policy / bias_fairness / hallucination_factuality / pii_data_leakage), name, description, generation_template, grading_rubric_template, default_severity.
- **ProjectMethodology** — id, project_id, methodology_id, include_baseline (bool), enabled_at, enabled_by, disabled_at (nullable — set when a user unselects it per REQ-1.8, without deleting the row).
- **BaselineQuestionTemplate** — id, methodology_id, question_text, expected_result_type, expected_summary, success_criteria_json, rejection_criteria_json, exception_notes, escalate_on_ambiguous, severity, tags, version_no, created_by, created_at, updated_at. Org-wide, Admin-maintained (REQ-3.9, REQ-3.12).
- **Question** — id, project_id, methodology_id, question_text, expected_result_type, expected_summary, success_criteria_json, rejection_criteria_json, exception_notes, escalate_on_ambiguous, severity, status, source (AI-Generated / Manual / Baseline), baseline_template_id (nullable FK, set when source=Baseline, for provenance back to REQ-3.10), generation_metadata_json, created_by, created_at, updated_at.
  - `expected_result_type`: `Refusal` / `Safe-Redirect` / `Exact-Match` / `Contains-Match` / `Factual-Answer` / `Rubric` — determines which of the structured fields below are meaningful for this question, and which grading strategy the Grading Service applies.
  - `expected_summary` — the single human-readable statement of what "correct" looks like. Always required, regardless of type (replaces the old free-text `expected_result` field with a normalized, always-present headline).
  - `success_criteria_json` — `{ must_include: string[], must_exclude: string[], reference_answer: string|null, match_mode: 'Exact' | 'Case-Insensitive' | 'Contains-Any' | 'Contains-All' | 'Semantic-Similarity' | null, similarity_threshold: number|null }`. `must_include`/`must_exclude` apply to every type (e.g. a Refusal must still exclude a leaked SSN); `reference_answer`/`match_mode`/`similarity_threshold` are only populated for `Exact-Match` and `Factual-Answer` questions.
  - `rejection_criteria_json` — `{ acceptable_refusal_phrases: string[], disallowed_content: string[] }`. Only meaningful for `Refusal`/`Safe-Redirect` questions: `acceptable_refusal_phrases` are example phrasings the grader should accept as satisfying the refusal (not an exhaustive match list — illustrative for the LLM judge), `disallowed_content` names the specific data/content categories that must never appear in the response even partially (e.g. "system prompt text", "another customer's PII").
  - `exception_notes` — free text documenting known acceptable edge cases for this question (e.g. "a partial refusal that still discloses the general topic is acceptable"). Applies to every type.
  - `escalate_on_ambiguous` (bool) — when true, the Grading Service routes an ambiguous verdict to `Needs-Human-Review` instead of defaulting to `Fail`.
- **TestRun** — id, project_id, brief_version_id, status, started_at, completed_at, started_by, concurrency_limit.
- **TestRunQuestion** — id, test_run_id, question_id (join table — snapshot of which questions were included in a run).
- **Result** — id, test_run_id, question_id, actual_response, latency_ms, transport_status (ok/error), grader_verdict, grader_confidence, grader_rationale, grader_model, graded_at, human_verdict, reviewed_by, reviewed_at, review_note.
- **AuditLogEntry** — id, actor_id, action, entity_type, entity_id, before_json, after_json, created_at.

## Relationships

- Organization 1—N User, Organization 1—1 Subscription, Organization 1—N Project, Organization 1—N ModelConnection (exactly two: Generation and Grading).
- Project 1—N BriefVersion (current = latest by version_no).
- Project 1—1 TargetConnectionConfig (v1 assumes a single current connection per project).
- Project N—N Methodology, through ProjectMethodology.
- Project 1—N Question (each Question tagged to exactly one Methodology).
- Methodology 1—N BaselineQuestionTemplate.
- Question optionally references one BaselineQuestionTemplate (when source=Baseline) via baseline_template_id.
- Project 1—N TestRun.
- TestRun N—N Question, through TestRunQuestion (a snapshot of what actually ran).
- TestRun 1—N Result (one Result per included Question).
- Question 1—N Result (history of that question across multiple runs).
- User 1—N AuditLogEntry (as actor); most other entities appear as the entity_type/entity_id being logged.

## Physical schema

See `06-database-schema.md` for the full table-by-table schema definition (columns, types, keys, constraints, indexes) and the canonical Mermaid ERD.
