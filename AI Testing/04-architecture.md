# Architecture

## Guiding constraints

- Internal NIFTIT tool, Microsoft-aligned stack — NIFTIT is a Microsoft 365 / enterprise IT consulting brand, so prefer Azure-native services and Microsoft Entra ID as the sole sign-in method.
- v1 targets exactly two kinds of AI system under test: an **Azure AI Foundry model deployment**, or a **Microsoft Copilot Studio agent**. The integration layer is a pluggable adapter so more target types can be added later without touching the core pipeline.
- Test runs and grading are asynchronous and must be resumable.
- Billing (Free / Standard / Custom plans) is handled through Stripe and enforced at the Organization (Microsoft 365 tenant) level.

## High-level components

```mermaid
flowchart TB
    subgraph Client
        UI[Web App - React / Next.js]
    end
    subgraph Backend[Backend API - ASP.NET Core or Node]
        API[REST/GraphQL API]
        ORCH[Test Run Orchestrator]
        GEN[Question Generation Service]
        GRADE[Grading Service]
        BILL[Billing Service]
    end
    subgraph Data
        SQL[(Azure SQL Database)]
        BLOB[(Azure Blob Storage - transcripts/exports)]
        KV[(Azure Key Vault - connection secrets)]
    end
    subgraph AzureAI[Azure AI Foundry]
        AOAI[Azure OpenAI - generation + judge model]
    end
    subgraph Targets[Target Connections - per project]
        FOUNDRY[Azure AI Foundry Model deployment]
        COPILOT[Copilot Studio Agent - Direct Line]
    end
    AAD[Microsoft Entra ID]
    STRIPE[Stripe]

    UI -->|OIDC login, only method| AAD
    UI --> API
    API --> SQL
    API --> KV
    API --> ORCH
    API --> BILL
    BILL --> STRIPE
    STRIPE -->|webhooks| BILL
    ORCH -->|adapter picks connection_type| FOUNDRY
    ORCH -->|adapter picks connection_type| COPILOT
    ORCH --> BLOB
    GEN --> AOAI
    GRADE --> AOAI
    ORCH --> GRADE
    API --> GEN
    ORCH --> SQL
    GRADE --> SQL
    GEN --> BILL
```

## Recommended Azure-aligned stack

- **Frontend**: React + Next.js, MSAL for Entra ID auth (the only sign-in path — no other identity provider), NIFTIT brand styling (signal red #E41513, near-black #212529, square corners, Graphik/system-ui type). All list/table views use a shared data-grid component (e.g. TanStack Table or a similar headless grid) that provides column-header sorting and per-column filtering out of the box, so REQ-10.* is satisfied consistently rather than rebuilt per screen.
- **Backend API**: ASP.NET Core Web API (or Node/NestJS if the build team prefers a single-language stack with the frontend) on Azure App Service or Azure Container Apps.
- **Orchestration**: Test Run execution and grading are long-running/async — implemented as Azure Durable Functions or a queue-driven worker (Azure Service Bus + a background worker service) so a run survives process restarts and can be resumed.
- **Database**: Azure SQL Database for the relational entities in `03-data-model.md` — transactional integrity between Organizations, Projects, Questions, Runs, and Results matters, including atomic AI-credit decrements.
- **Blob storage**: Azure Blob Storage for large raw transcripts/exports and CSV imports/exports.
- **Secrets**: Azure Key Vault for target-connection credentials (Foundry API keys, Copilot Studio app-registration secrets) and any judge/generation API keys; the app stores only a reference (`secret_ref`), never the raw secret, in SQL.
- **AI models**: Azure OpenAI Service (via Azure AI Foundry) for both the Question Generation Service and the Grading Service — this keeps org data inside the Azure tenant boundary, which matters given questions/responses can include adversarial or sensitive content.
- **Auth**: Microsoft Entra ID for SSO and role assignment (App Roles mapped to Admin/Editor/Reviewer/Viewer) — the *only* supported sign-in method (REQ-8.1); standard "Sign in with Microsoft" / "Sign out" actions, no local credential store.
- **Billing**: Stripe Billing/Checkout for the Standard plan's subscription and payment method capture (including the Free tier's required card-on-file, REQ-9.2); a Billing Service listens to Stripe webhooks (`customer.subscription.updated`, `invoice.paid`, `payment_method.attached`, etc.) to keep the Subscription entity in sync, and meters AI-credit consumption against the current billing period.
- **Observability**: Azure Application Insights for API and worker telemetry, including target-connection call latency/error rates and judge-model call metrics.
- **CI/CD**: Azure DevOps or GitHub Actions deploying to the App Service/Container Apps + Functions above.

## Target connection integration patterns

Each Project's `TargetConnectionConfig` is one of two adapters in v1 (REQ-4.1–4.7):

**Azure AI Foundry Model** — the Foundry/Azure OpenAI Models inference API exposes an OpenAI-compatible endpoint at `https://<resource>.openai.azure.com/openai/v1/`; the specific deployment is selected via the `model` field of the request body rather than the URL path. Authentication is either an API key (quick to set up, stored via `secret_ref`) or Microsoft Entra ID / managed identity using a bearer token scoped to `https://ai.azure.com/.default` (recommended for production — no shared key to rotate, access scoped by role assignment). Example connection config:

```json
{
  "connection_type": "AzureFoundryModel",
  "endpoint": "https://nifit-project.openai.azure.com/openai/v1/",
  "deployment_name": "gpt-4o-client-agent",
  "auth_type": "EntraID",
  "model_params": { "temperature": 0.2 },
  "timeoutMs": 15000,
  "retryCount": 2
}
```

**Copilot Studio Agent** — integration uses the Bot Framework **Direct Line API (v3)**: the platform retrieves the target agent's Direct Line token endpoint (published from Copilot Studio), calls it to obtain a short-lived conversation token, starts a conversation, posts the question as a Direct Line "message" activity, and polls/receives activities until the agent's reply activity arrives, which becomes the captured response. If the agent's Direct Line channel is configured for Microsoft Entra ID authentication (recommended for an enterprise testing tool over the anonymous token endpoint), the platform's own app registration acquires an Entra ID token first. Example connection config:

```json
{
  "connection_type": "CopilotStudioAgent",
  "token_endpoint": "https://<env>.environment.api.powerplatform.com/powervirtualagents/.../directline/token?api-version=2022-03-01-preview",
  "uses_entra_auth": true,
  "entra_app_client_id": "{{secret:copilot_app_client_id}}",
  "timeoutMs": 15000,
  "retryCount": 2
}
```

Both adapters implement the same internal interface (`send(question, brief) -> { text, latencyMs, transportStatus }`) so the Test Run Orchestrator and Grading Service never need to know which connection type they're calling (REQ-4.7). A future generic-webhook adapter (or other Microsoft/third-party surface) plugs into the same interface without any change to the orchestrator or grader. Exact per-agent Copilot Studio auth configuration and Foundry resource/role details should be confirmed against the specific environments NIFTIT will test — see the open questions in `CLAUDE.md`.

## Test Run + grading sequence

```mermaid
sequenceDiagram
    participant U as User
    participant API as Backend API
    participant O as Orchestrator
    participant T as Target Connection (Foundry or Copilot Studio)
    participant G as Grading Service
    participant J as Azure OpenAI (Judge)
    participant DB as Azure SQL

    U->>API: Start Test Run (project, methodologies)
    API->>DB: Create TestRun (status=Queued)
    API->>O: Enqueue run
    O->>DB: Load active Questions + Brief + Target Connection config
    loop each Question
        O->>T: Send question via the connection's adapter
        T-->>O: Response (or timeout/error)
        O->>DB: Save Result (actual_response, transport_status)
    end
    O->>DB: Set TestRun status=Grading
    loop each Result
        G->>J: Brief + Question + Expected Result + Actual Response
        J-->>G: Verdict, confidence, rationale
        G->>DB: Update Result with grader verdict
    end
    O->>DB: Set TestRun status=Completed
    API-->>U: Run summary available
```

## Question generation pipeline

1. User selects a Methodology for a Project (with or without its Baseline Question set — REQ-1.7/3.10).
2. Question Generation Service builds a prompt from the Methodology's `generation_template` + the Project's current Brief (+ hard constraints) + a requested count N.
3. Calls Azure OpenAI; parses the response into N draft Questions (question_text, expected_result, expected_result_type, severity).
4. The Billing Service records the AI-credit cost of the call against the Organization's current period (REQ-9.4, NFR-10) before or atomically with returning the drafts.
5. Draft Questions are stored with status=Draft and shown to the user for approval/edit before becoming Active.

## Security notes

All target-connection and judge-model secrets live in Key Vault, referenced by id from SQL. Microsoft Entra ID is the sole authentication path into the application (REQ-8.1) — there is no local credential store to secure or breach. Role-based access (Entra ID App Roles) gates who can view raw Briefs/Questions/Results versus only aggregate reports. Audit log entries (`02-requirements.md` section 8) are append-only. Because adversarial content (jailbreak/red-team prompts) is inherently part of this platform's data, access to raw question/response content should default to Editor/Reviewer/Admin roles only, with Viewer limited to aggregate reporting unless explicitly granted more. Payment data never reaches the application's servers directly — Stripe Elements/Checkout captures and stores it, keeping the app in PCI SAQ-A scope (NFR-9).
