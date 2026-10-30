# Architecture

## Guiding constraints

- Internal NIFTIT tool, Microsoft-aligned stack — NIFTIT is a Microsoft 365 / enterprise IT consulting brand, so prefer Azure-native services and Microsoft Entra ID as the sole sign-in method.
- v1 targets five kinds of AI system under test: an **Azure AI Foundry model deployment**, a **Microsoft Copilot Studio agent**, a direct **OpenAI** API connection, a direct **Claude (Anthropic)** API connection, or a **Custom Connection** (generic HTTP webhook) for anything else. The integration layer is a pluggable adapter so still more target types can be added later without touching the core pipeline.
- Test runs and grading are asynchronous and must be resumable — this is a hard requirement on the hosting/orchestration choice, not just an implementation detail (see "Async test execution design" below).
- Billing (Free / Standard / Custom plans) is handled through Stripe and enforced at the Organization (Microsoft 365 tenant) level.
- The entire solution should run on Azure end-to-end (web app, API, database, async workers) so it can be owned and operated the same way NIFTIT already operates its Microsoft 365 tenant — a single cloud, a single identity provider, a single billing relationship (minus Stripe itself).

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
    subgraph AzureAI[Org-owned AI Model Connections - Bring Your Own Key]
        AOAI[Generation + Grading model - org's own Azure OpenAI / OpenAI / Claude / Custom endpoint]
    end
    subgraph Targets[Target Connections - per project]
        FOUNDRY[Azure AI Foundry Model deployment]
        COPILOT[Copilot Studio Agent - Direct Line]
        OPENAI[OpenAI API]
        CLAUDE[Claude - Anthropic API]
        CUSTOM[Custom Connection - generic webhook]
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
    ORCH -->|adapter picks connection_type| OPENAI
    ORCH -->|adapter picks connection_type| CLAUDE
    ORCH -->|adapter picks connection_type| CUSTOM
    ORCH --> BLOB
    GEN --> AOAI
    GRADE --> AOAI
    ORCH --> GRADE
    API --> GEN
    ORCH --> SQL
    GRADE --> SQL
    GEN --> BILL
```

This diagram shows the _logical_ components; the sections below map each one onto a concrete Azure service, and explain why.

## Azure hosting architecture — deep dive

### Compute: what actually hosts the web app and the API

| Component                                | Recommended Azure service                                                                         | Why                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Frontend (React/Next.js)                 | **Azure App Service (Linux, Node 20), Premium v3 plan**, with a staging deployment slot           | Next.js needs a Node runtime for SSR (auth-aware pages, server components) — App Service is the simplest fully-managed option that still supports VNet integration, deployment slots, and autoscale. (Azure Static Web Apps is a fine alternative if the team commits to Next.js's static/hybrid export mode and doesn't need server-side secrets in the frontend tier.) |
| Backend API (ASP.NET Core)               | **Azure App Service (Linux, .NET 8), Premium v3 plan**, own App Service Plan, with a staging slot | Same managed-platform benefits as the frontend, kept on a separate plan so a frontend traffic spike can't starve API compute (and vice versa). System-assigned Managed Identity grants it access to SQL, Key Vault, Blob, and Service Bus without any stored credentials.                                                                                                |
| Async orchestration (Test Run + Grading) | **Azure Durable Functions, Premium plan (EP1+)**, VNet-integrated                                 | See "Async test execution design" below — this is the one component where the compute model itself (not just "a background thread") matters, because the async/resumable requirement is best satisfied by Durable Functions' built-in checkpointing rather than hand-rolled polling.                                                                                     |
| Kickoff queue (API → Orchestrator)       | **Azure Service Bus, Standard tier** (Premium if throughput/VNet requirements grow)               | Decouples "user clicked Start Test Run" from "the orchestrator picked it up" — the API can return immediately, and a Service Bus-triggered Durable Function starts the orchestration. Also gives natural retry/dead-letter handling if the orchestrator is temporarily unavailable during a deployment.                                                                  |

Both App Service plans and the Functions Premium plan live in the same Azure region and are VNet-integrated into the same virtual network as the private-endpointed data services, so all east-west traffic (API → SQL, Functions → Key Vault, etc.) stays off the public internet.

**Why not Azure Container Apps for everything?** Container Apps is a reasonable alternative (consistent compute model for web + API + worker, scale-to-zero for cost, KEDA-based autoscaling on Service Bus queue depth) and is worth reconsidering if the team standardizes on containers for CI/CD. It's not the top recommendation here mainly because Durable Functions' orchestration-history/checkpointing model is a better structural fit for "fan out to N target-connection calls, fan in, then fan out to N grading calls, fan in" than hand-rolling that pattern inside a generic container worker — see below.

### Async test execution design

This is the part of the architecture that most directly answers "the test would be async." A Test Run has two async, resumable phases (REQ-5.\*, REQ-6.5, NFR-3):

1. **Execution phase** — send every included Question to the Project's Target Connection adapter, recording the raw response (or transport error) for each.
2. **Grading phase** — send every captured Result to the Grading Service (LLM-as-judge), recording the verdict.

Both phases are naturally a **fan-out/fan-in** pattern with a configurable concurrency limit (REQ-5.2), and both need to survive a process restart mid-run without losing completed work (NFR-3) — which is exactly what the **Durable Functions Fan-out/Fan-in pattern** is designed for:

```mermaid
flowchart LR
    subgraph SB[Azure Service Bus]
        Q[test-run-queue]
    end
    subgraph DF[Durable Functions - Premium Plan]
        TRIG[Service Bus trigger function]
        ORCH[TestRunOrchestrator - orchestrator function]
        subgraph Exec[Execution fan-out]
            A1[SendToTargetActivity #1]
            A2[SendToTargetActivity #2]
            AN[SendToTargetActivity #N]
        end
        subgraph Grade[Grading fan-out]
            G1[GradeResultActivity #1]
            G2[GradeResultActivity #2]
            GN[GradeResultActivity #N]
        end
        HUB[(Durable Task Hub - Azure Storage)]
    end

    Q --> TRIG --> ORCH
    ORCH -->|fan-out, concurrency-limited| A1 & A2 & AN
    A1 & A2 & AN -->|fan-in| ORCH
    ORCH -->|fan-out, concurrency-limited| G1 & G2 & GN
    G1 & G2 & GN -->|fan-in| ORCH
    ORCH <-.orchestration state, checkpointed after every activity.-> HUB
```

Key properties this gives the platform, mapped directly to requirements:

- **Resumability (NFR-3)** — the Durable Task Hub (an Azure Storage account) checkpoints orchestration state after every completed activity. If the Function App restarts (deployment, scale-in, transient fault) mid-run, the orchestrator replays from its history and resumes exactly where it left off — no completed `SendToTargetActivity`/`GradeResultActivity` call is ever repeated, and no in-flight `TestRun` is lost.
- **Bounded concurrency (REQ-5.2)** — the orchestrator fans out using the run's `concurrency_limit` (e.g. via a semaphore/batching pattern over `Task.WhenAll`), so a 500-question run doesn't open 500 simultaneous connections to a target system that may rate-limit.
- **Per-call timeout/retry (REQ-4.6)** — each `SendToTargetActivity` call sets its own Durable Functions retry policy (exponential backoff, max attempts) independent of the orchestrator, and a `transport_status = 'error'` Result is recorded rather than failing the whole run when a single question's call exhausts its retries.
- **Async, retried grading (REQ-6.5)** — the grading fan-out is a separate phase from execution, so a Result stuck without a grader verdict past a timeout is easy to detect (query `results` for `graded_at IS NULL` past a threshold) and route to manual grading, exactly as REQ-6.5 requires.
- **Observability of a specific run** — `TestRun.orchestration_instance_id` (see `06-database-schema.md`) stores the Durable Functions instance id, so the API can call the Durable Functions status endpoint (`GetStatusAsync`) to show live progress, and an operator can inspect/replay a specific run's history in the Durable Functions extension's built-in tooling.
- **Idempotency** — `test_run_questions` and `results` both carry a `UNIQUE(test_run_id, question_id)` constraint (see `06-database-schema.md`), so even if an activity function's _write_ is retried after a transient SQL failure (the call itself succeeded but the ack was lost), the write is a safe upsert rather than a duplicate row.

### Data & storage

| Data                                                                                                                     | Azure service                                             | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Relational data (all entities in `06-database-schema.md`)                                                                | **Azure SQL Database**                                    | General Purpose (serverless, auto-pause) for dev/test to save cost; General Purpose (provisioned) or Hyperscale for staging/prod depending on the concurrent-Project/Test-Run scale actually observed (NFR-8: 50 concurrent Projects, runs up to 500 questions). Zone-redundant configuration in prod for HA. Entra ID-only authentication (no SQL logins), Transparent Data Encryption on by default, Private Endpoint into the app VNet. |
| Large/raw artifacts (full transcripts, CSV import/export files)                                                          | **Azure Storage Account (Blob), Standard GPv2, Hot tier** | Keeps large text blobs (e.g. very long transcripts) out of SQL row storage; SQL keeps a blob URI, not the content, for anything above a size threshold.                                                                                                                                                                                                                                                                                    |
| Durable Functions task hub                                                                                               | **Separate Azure Storage Account**                        | Isolated from the Blob storage account above so heavy Durable Functions control-queue traffic during a large Test Run never competes with transcript/export blob throughput.                                                                                                                                                                                                                                                               |
| Secrets (target-connection credentials, the Organization's own Generation/Grading model API keys, Stripe webhook secret) | **Azure Key Vault, Standard tier**                        | RBAC authorization mode (not vault access policies); only Managed Identities and named human Admins get access; the application database stores only `secret_ref` (a Key Vault secret URI), never the raw secret (NFR-1).                                                                                                                                                                                                                  |

### Networking & security

- A single **Azure Virtual Network** per environment, with dedicated subnets for: App Service VNet Integration, Functions Premium plan VNet Integration, and Private Endpoints (one subnet is enough for SQL + Key Vault + both Storage accounts + Service Bus).
- **Azure Front Door (Standard/Premium)** in front of the frontend App Service (and, if the API is ever called directly from outside the SPA's own backend calls, the API App Service too) — gives WAF, a single custom domain + managed TLS certificate, and a ready-made path to multi-region failover later without re-architecting.
- Every data service (SQL, Key Vault, both Storage accounts, Service Bus) is reachable only via **Private Endpoint** inside the VNet; public network access is disabled on all of them. The only public ingress point is Front Door → App Service.
- **Microsoft Entra ID** is the sole identity provider end to end (REQ-8.1): one app registration (SPA) for the frontend using MSAL.js, one confidential app registration for the API validating Entra ID-issued access tokens and mapping App Roles to Admin/Editor/Reviewer/Viewer, and **system-assigned Managed Identities** on the API App Service and the Durable Functions app for all Azure-to-Azure calls (SQL, Key Vault, Blob, Service Bus) — no connection strings or shared keys stored anywhere.
- Stripe is the one external (non-Azure) dependency by necessity — its webhook endpoint on the API is verified via Stripe's webhook signing secret (itself stored in Key Vault), and Stripe Elements/Checkout means cardholder data never reaches Azure at all (NFR-9).

### Identity & access summary

| Identity                                                              | Used for                          | Granted access                                                                                                                                                                                                                  |
| --------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entra ID users (Admin/Editor/Reviewer/Viewer App Roles)               | Human sign-in to the web app      | API authorization only — no direct Azure resource access                                                                                                                                                                        |
| API App Service system-assigned identity                              | API runtime                       | Key Vault Secrets User; SQL contained database user (data reader/writer via app roles, not `db_owner`); Storage Blob Data Contributor; Service Bus Data Sender                                                                  |
| Durable Functions system-assigned identity                            | Orchestrator + activity functions | Key Vault Secrets User; SQL contained database user; Storage Blob Data Contributor; Service Bus Data Receiver; outbound HTTPS calls to whichever Generation/Grading model endpoint each Organization has configured (REQ-11.\*) |
| CI/CD service principal (OIDC federated credential, no stored secret) | Deployments                       | Contributor scoped to the environment's resource group only                                                                                                                                                                     |

### Observability

- **Azure Application Insights** (workspace-based, one Log Analytics workspace per environment) auto-instruments both App Service apps and the Durable Functions app; Durable Functions' own extension emits orchestration-level traces (start/replay/complete per instance) directly into the same workspace.
- Dashboards/alerts on: Test Run failure rate, Service Bus dead-letter queue depth, Durable Functions orchestrator replay/failure counts, target-connection call latency and error rate per connection type, the Organization's configured Grading (judge) model call latency/error rate, and Azure SQL DTU/vCore utilization.
- Every target-connection and Generation/Grading model call is logged with request/response metadata, latency, and status (NFR-5); adversarial question/response payloads are redactable from log sinks via Application Insights sampling/telemetry processors if that's required later.

### CI/CD & environments

- **Environments**: `dev`, `staging` (mirrors prod topology at smaller SKU/scale), `prod` — each its own resource group, its own Azure SQL database, its own Key Vault, and its own VNet, so a mistake in dev can never reach prod data.
- **Pipeline**: GitHub Actions or Azure DevOps Pipelines, authenticating to Azure via **OIDC federated credentials** (no long-lived service principal secrets); deploys to each App Service's staging slot first, runs smoke tests, then swaps; deploys the Functions app the same way where slots are supported.
- Database migrations run as an explicit pipeline step (see `06-database-schema.md` → Migration & seeding notes) before the slot swap, never automatically on app startup.

### Cost, scaling & disaster recovery

- **Scale-out**: App Service Premium v3 autoscale rules on CPU% and (for the API) request queue length; Durable Functions Premium plan autoscales activity-function instances based on the Service Bus/control-queue backlog, which is what actually lets a 500-question Test Run (NFR-8) finish in a bounded time window (NFR-3) without manual intervention.
- **Cost control for an internal tool**: dev/test can run on cheaper SKUs (App Service Basic/Standard, SQL serverless with auto-pause, Functions Consumption plan instead of Premium — accepting cold starts and no VNet integration in dev only) since NIFTIT is the only tenant using those environments.
- **HA**: prod Azure SQL Database configured zone-redundant; both Storage accounts zone-redundant (ZRS); App Service Premium v3 plans run a minimum of 2 instances across availability zones in prod.
- **DR**: v1 is single-region with zone redundancy, which is sufficient for an internal tool's availability bar; Azure SQL auto-failover groups + Front Door origin failover to a secondary-region deployment is a documented future enhancement, not required for v1 (flag as an open question if NIFTIT's DR expectations are stricter than "zone redundant, single region").

## Recommended Azure-aligned stack (quick reference)

- **Frontend**: React + Next.js on Azure App Service (Linux), MSAL for Entra ID auth (the only sign-in path — no other identity provider), NIFTIT brand styling (signal red #E41513, near-black #212529, square corners, Graphik/system-ui type). All list/table views use a shared data-grid component (e.g. TanStack Table or a similar headless grid) that provides column-header sorting and per-column filtering out of the box, so REQ-10.\* is satisfied consistently rather than rebuilt per screen.
- **Backend API**: ASP.NET Core Web API (or Node/NestJS if the build team prefers a single-language stack with the frontend) on Azure App Service, own Premium v3 plan.
- **Orchestration**: Test Run execution and grading are long-running/async and must be resumable — implemented as Azure Durable Functions (Premium plan) with the Fan-out/Fan-in pattern described above, triggered off an Azure Service Bus queue.
- **Database**: Azure SQL Database for the relational entities in `06-database-schema.md` — transactional integrity between Organizations, Projects, Questions, Runs, and Results matters.
- **Blob storage**: Azure Blob Storage for large raw transcripts/exports and CSV imports/exports (separate storage account from the Durable Functions task hub).
- **Secrets**: Azure Key Vault for target-connection credentials (Foundry API keys, Copilot Studio app-registration secrets, OpenAI/Claude API keys, Custom Connection headers/credentials) and the Organization's own Generation/Grading model API keys (REQ-11.\*); the app stores only a reference (`secret_ref`), never the raw secret, in SQL.
- **AI models**: bring-your-own-key — each Organization configures its own Generation Model connection and Grading (Judge) Model connection (Azure OpenAI, OpenAI, Claude/Anthropic, or a Custom OpenAI-compatible endpoint), stored per Organization and called directly from the Question Generation Service and the Grading Service. NIFTIT never processes or fronts this AI usage (REQ-9.4, REQ-11.\*).
- **Auth**: Microsoft Entra ID for SSO and role assignment (App Roles mapped to Admin/Editor/Reviewer/Viewer) — the _only_ supported sign-in method (REQ-8.1); standard "Sign in with Microsoft" / "Sign out" actions, no local credential store.
- **Billing**: Stripe Billing/Checkout for the Standard plan's subscription and payment method capture (including the Free tier's required card-on-file, REQ-9.2); a Billing Service listens to Stripe webhooks (`customer.subscription.updated`, `invoice.paid`, `payment_method.attached`, etc.) to keep the Subscription entity in sync. Billing never meters AI usage — that runs entirely against the Organization's own Model Connections (REQ-9.4, REQ-11.\*).
- **Observability**: Azure Application Insights for API and worker telemetry, including target-connection call latency/error rates and the Organization's configured Generation/Grading model call metrics.
- **CI/CD**: Azure DevOps or GitHub Actions deploying to the App Service + Functions above via OIDC, environment-per-stage (dev/staging/prod).

## Azure deployment diagram

```mermaid
flowchart TB
    subgraph Internet
        USER[NIFTIT users - Microsoft 365 accounts]
        STRIPEEXT[Stripe]
        AITARGETS[External target APIs - OpenAI, Anthropic, Custom]
    end

    subgraph AzureTenant[Azure Subscription - per environment resource group]
        AAD[Microsoft Entra ID]
        FD[Azure Front Door - WAF + TLS]

        subgraph VNet[Virtual Network]
            subgraph AppSubnet[App Service Integration Subnet]
                WEBAPP[App Service: Web App - Next.js]
                APIAPP[App Service: API - ASP.NET Core]
            end
            subgraph FuncSubnet[Functions Integration Subnet]
                DFAPP[Durable Functions - Premium Plan]
            end
            subgraph PeSubnet[Private Endpoint Subnet]
                PE_SQL[(Private Endpoint: SQL)]
                PE_KV[(Private Endpoint: Key Vault)]
                PE_BLOB[(Private Endpoint: Blob Storage)]
                PE_SB[(Private Endpoint: Service Bus)]
            end
        end

        SQL[(Azure SQL Database)]
        KV[(Azure Key Vault)]
        BLOB[(Blob Storage - transcripts/exports)]
        TASKHUB[(Storage Account - Durable Task Hub)]
        SB[[Azure Service Bus - test-run-queue]]
        AOAI[Org-owned Generation + Grading model connection]
        AI[Application Insights + Log Analytics]
    end

    USER -->|Sign in - OIDC| AAD
    USER --> FD --> WEBAPP
    WEBAPP --> APIAPP
    AAD -.->|token validation| APIAPP
    APIAPP --> PE_SQL --> SQL
    APIAPP --> PE_KV --> KV
    APIAPP --> PE_BLOB --> BLOB
    APIAPP --> PE_SB --> SB
    APIAPP -->|webhooks + API calls| STRIPEEXT
    SB --> DFAPP
    DFAPP --> PE_SQL
    DFAPP --> PE_KV
    DFAPP --> TASKHUB
    DFAPP --> AOAI
    DFAPP -->|per Target Connection adapter| AITARGETS
    APIAPP --> AOAI
    WEBAPP -.telemetry.-> AI
    APIAPP -.telemetry.-> AI
    DFAPP -.telemetry.-> AI
```

## Target connection integration patterns

Each Project's `TargetConnectionConfig` is one of five adapters in v1 (REQ-4.1–4.7):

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

**OpenAI** — a direct call to the OpenAI Chat Completions/Responses API, for testing a raw model rather than an Azure-hosted deployment or an agent. Auth is always an API key (`secret_ref`), optionally scoped to an Organization ID. Example connection config:

```json
{
	"connection_type": "OpenAI",
	"api_base_url": "https://api.openai.com/v1",
	"model": "gpt-4o",
	"organization_id": null,
	"timeoutMs": 15000,
	"retryCount": 2
}
```

**Claude (Anthropic)** — a direct call to the Anthropic Messages API. Auth is always an API key (`secret_ref`); Anthropic additionally requires an `anthropic-version` request header pinned to a specific API version. Example connection config:

```json
{
	"connection_type": "Claude",
	"api_base_url": "https://api.anthropic.com/v1",
	"model": "claude-opus-4-1",
	"anthropic_version": "2023-06-01",
	"timeoutMs": 15000,
	"retryCount": 2
}
```

**Custom Connection** — a generic HTTP webhook adapter for any target not covered by the four connection types above (an internal API, a third-party chatbot platform, etc.). The user supplies the request URL, HTTP method, custom headers, and a request body template with a `{{question}}` placeholder; the response is extracted from the raw HTTP response body via a JSONPath expression. Auth is configurable per connection (`None` / API Key header / Bearer token / Basic auth). Example connection config:

```json
{
	"connection_type": "Custom",
	"request_url": "https://internal-bot.example.com/api/chat",
	"http_method": "POST",
	"auth_type": "Bearer Token",
	"headers_json": { "X-Client-Id": "niftit-testing" },
	"request_body_template": "{\"message\": \"{{question}}\"}",
	"response_extract_path": "$.data.reply",
	"timeoutMs": 15000,
	"retryCount": 2
}
```

All five adapters implement the same internal interface (`send(question, brief) -> { text, latencyMs, transportStatus }`) so the Test Run Orchestrator and Grading Service never need to know which connection type they're calling (REQ-4.7). Additional adapters can plug into the same interface later without any change to the orchestrator or grader. Exact per-agent Copilot Studio auth configuration and Foundry resource/role details should be confirmed against the specific environments NIFTIT will test — see the open questions in `CLAUDE.md`.

## Test Run + grading sequence

```mermaid
sequenceDiagram
    participant U as User
    participant API as Backend API (App Service)
    participant SB as Service Bus (test-run-queue)
    participant O as TestRunOrchestrator (Durable Functions)
    participant T as Target Connection adapter (Foundry / Copilot Studio / OpenAI / Claude / Custom)
    participant G as Grading Service (activity function)
    participant J as Organization's configured Grading (Judge) Model
    participant DB as Azure SQL

    U->>API: Start Test Run (project, methodologies)
    API->>DB: Create TestRun (status=Queued)
    API->>DB: Snapshot active Questions into TestRunQuestion
    API->>SB: Enqueue run-start message (test_run_id)
    API-->>U: 202 Accepted (TestRun id)
    SB->>O: Trigger orchestration (durable instance created)
    DB-->>O: TestRun.orchestration_instance_id saved
    O->>DB: Load Questions + Brief version + Target Connection config
    O->>DB: Set TestRun status=Running
    par fan-out, bounded by concurrency_limit
        O->>T: SendToTargetActivity(question) - per question
        T-->>O: Response (or timeout/error), with per-activity retry policy
        O->>DB: Upsert Result (actual_response, latency_ms, transport_status)
    end
    Note over O,DB: Fan-in complete - checkpointed in Durable Task Hub, resumable if interrupted
    O->>DB: Set TestRun status=Grading
    par fan-out, bounded by concurrency_limit
        O->>G: GradeResultActivity(result) - per result
        G->>J: Brief + Question + Expected Result + Actual Response
        J-->>G: Verdict, confidence, rationale
        G->>DB: Update Result with grader verdict
    end
    O->>DB: Set TestRun status=Completed
    U->>API: Poll / subscribe for run status
    API->>O: GetStatusAsync(orchestration_instance_id)
    API-->>U: Run summary available
```

## Question generation pipeline

1. User selects a Methodology for a Project (with or without its Baseline Question set — REQ-1.7/3.10).
2. Question Generation Service builds a prompt from the Methodology's `generation_template` + the Project's current Brief (+ hard constraints) + a requested count N.
3. Calls the Organization's configured Generation Model Connection (REQ-11.1–11.3); parses the response into N draft Questions (question_text, expected_result, expected_result_type, severity). If no Generation Model Connection is configured for the Organization, generation is blocked with a clear error (REQ-11.7, NFR-10) rather than falling back to a shared model.
4. Draft Questions are stored with status=Draft and shown to the user for approval/edit before becoming Active.

## Security notes

All target-connection and judge-model secrets live in Key Vault, referenced by id from SQL (schema in `06-database-schema.md`). Microsoft Entra ID is the sole authentication path into the application (REQ-8.1) — there is no local credential store to secure or breach. Role-based access (Entra ID App Roles) gates who can view raw Briefs/Questions/Results versus only aggregate reports. Audit log entries (`02-requirements.md` section 8) are append-only — enforced with a database-level `DENY UPDATE, DELETE` grant on the application identity for `audit_log_entries`, not just application logic. Because adversarial content (jailbreak/red-team prompts) is inherently part of this platform's data, access to raw question/response content should default to Editor/Reviewer/Admin roles only, with Viewer limited to aggregate reporting unless explicitly granted more. Every data service (SQL, Key Vault, both Storage accounts, Service Bus) is reachable only via Private Endpoint — there is no public network path to the data plane, only to the Front Door-fronted web app. Payment data never reaches the application's servers directly — Stripe Elements/Checkout captures and stores it, keeping the app in PCI SAQ-A scope (NFR-9).
