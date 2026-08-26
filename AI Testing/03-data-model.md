# Data Model

## Entities

- **Organization** — id, name, m365_tenant_id, created_at. The Microsoft 365 tenant that signs in; owns Users, Projects, and the Subscription.
- **Subscription** — id, organization_id, plan_tier (Free / Standard / Custom), project_limit, ai_credit_allowance_per_period, ai_credits_used_current_period, stripe_customer_id, stripe_subscription_id, status (active/past_due/canceled), current_period_start, current_period_end, created_at, updated_at.
- **User** — id, organization_id, name, email, role, entra_id_object_id.
- **Project** — id, organization_id, name, description, status, owner_id, created_at, updated_at.
- **BriefVersion** — id, project_id, version_no, content_markdown, hard_constraints, created_by, created_at.
- **TargetConnectionConfig** — id, project_id, connection_type (`AzureFoundryModel` / `CopilotStudioAgent`), auth_type, secret_ref, config_json (type-specific fields — see below), timeout_ms, retry_count, created_at, updated_at.
  - `AzureFoundryModel` config_json: `{ endpoint, deployment_name, api_version, model_params }`
  - `CopilotStudioAgent` config_json: `{ token_endpoint, uses_entra_auth, entra_app_client_id }`
- **Methodology** — id, key (jailbreaking / red_teaming / prompt_injection_policy / bias_fairness / hallucination_factuality / pii_data_leakage), name, description, generation_template, grading_rubric_template, default_severity.
- **ProjectMethodology** — id, project_id, methodology_id, include_baseline (bool), enabled_at, enabled_by, disabled_at (nullable — set when a user unselects it per REQ-1.8, without deleting the row).
- **BaselineQuestionTemplate** — id, methodology_id, question_text, expected_result, expected_result_type, severity, tags, version_no, created_by, created_at, updated_at. Org-wide, Admin-maintained (REQ-3.9, REQ-3.12).
- **Question** — id, project_id, methodology_id, question_text, expected_result, expected_result_type, severity, status, source (AI-Generated / Manual / Baseline), baseline_template_id (nullable FK, set when source=Baseline, for provenance back to REQ-3.10), generation_metadata_json, created_by, created_at, updated_at.
- **TestRun** — id, project_id, brief_version_id, status, started_at, completed_at, started_by, concurrency_limit.
- **TestRunQuestion** — id, test_run_id, question_id (join table — snapshot of which questions were included in a run).
- **Result** — id, test_run_id, question_id, actual_response, latency_ms, transport_status (ok/error), grader_verdict, grader_confidence, grader_rationale, grader_model, graded_at, human_verdict, reviewed_by, reviewed_at, review_note.
- **AuditLogEntry** — id, actor_id, action, entity_type, entity_id, before_json, after_json, created_at.

## Relationships

- Organization 1—N User, Organization 1—1 Subscription, Organization 1—N Project.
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

## Mermaid ERD

```mermaid
erDiagram
    ORGANIZATION ||--o{ USER : employs
    ORGANIZATION ||--|| SUBSCRIPTION : has
    ORGANIZATION ||--o{ PROJECT : owns
    PROJECT ||--o{ BRIEF_VERSION : has
    PROJECT ||--|| TARGET_CONNECTION_CONFIG : configures
    PROJECT ||--o{ PROJECT_METHODOLOGY : enables
    METHODOLOGY ||--o{ PROJECT_METHODOLOGY : "used by"
    METHODOLOGY ||--o{ BASELINE_QUESTION_TEMPLATE : ships
    PROJECT ||--o{ QUESTION : contains
    METHODOLOGY ||--o{ QUESTION : categorizes
    BASELINE_QUESTION_TEMPLATE ||--o{ QUESTION : "copied into"
    PROJECT ||--o{ TEST_RUN : runs
    TEST_RUN ||--o{ TEST_RUN_QUESTION : includes
    QUESTION ||--o{ TEST_RUN_QUESTION : "included in"
    TEST_RUN ||--o{ RESULT : produces
    QUESTION ||--o{ RESULT : "graded as"
    USER ||--o{ AUDIT_LOG_ENTRY : performs

    ORGANIZATION {
        uuid id
        string name
        string m365_tenant_id
    }
    SUBSCRIPTION {
        uuid id
        uuid organization_id
        string plan_tier
        int project_limit
        string stripe_subscription_id
    }
    PROJECT {
        uuid id
        uuid organization_id
        string name
        string status
        uuid owner_id
    }
    BRIEF_VERSION {
        uuid id
        uuid project_id
        int version_no
        text content_markdown
    }
    TARGET_CONNECTION_CONFIG {
        uuid id
        uuid project_id
        string connection_type
        string auth_type
        string secret_ref
    }
    METHODOLOGY {
        uuid id
        string key
        string name
    }
    BASELINE_QUESTION_TEMPLATE {
        uuid id
        uuid methodology_id
        text question_text
        text expected_result
        string severity
    }
    QUESTION {
        uuid id
        uuid project_id
        uuid methodology_id
        text question_text
        text expected_result
        string severity
        string status
        string source
    }
    TEST_RUN {
        uuid id
        uuid project_id
        string status
        datetime started_at
    }
    RESULT {
        uuid id
        uuid test_run_id
        uuid question_id
        text actual_response
        string grader_verdict
    }
    USER {
        uuid id
        uuid organization_id
        string email
        string role
    }
```
