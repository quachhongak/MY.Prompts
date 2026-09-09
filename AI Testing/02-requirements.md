# AI Internal Testing Platform — Requirements

Requirement IDs (REQ-_, NFR-_) are meant to be used as acceptance criteria by the coding project. See `01-product-brief.md` for context, `03-data-model.md` / `04-architecture.md` for how these map to entities and system design, and `CHANGELOG.md` for the history of changes to this document.

## 1. Project Management

- REQ-1.1 A user can create a new Project with a name, short description, and owner.
- REQ-1.2 A Project has a status: Draft, Active, or Archived.
- REQ-1.3 A user can view a list of all Projects, filterable by status and owner, and open any Project to see its Brief, target connection, enabled methodologies, question sets, and test run history.
- REQ-1.4 A user can edit a Project's name, description, and Brief at any time; Brief edits are versioned (see REQ-2.2).
- REQ-1.5 A user can archive a Project without deleting its history.
- REQ-1.6 A user can duplicate a Project (copying Brief, target connection config, and methodology selections but not test history) to start a new variant quickly.
- REQ-1.7 During Project creation, the user selects which of the available methodologies (`05-testing-methodologies.md`) to enable for this Project. Zero or more may be chosen at creation time. For each methodology selected, the user can also choose, via a per-methodology toggle, whether to include NIFTIT's baseline question set for it (see REQ-3.9–3.12).
- REQ-1.8 After creation, a user can enable additional methodologies or disable (unselect) previously enabled ones at any time. Disabling a methodology retires its Active questions — they stop being included in new Test Runs — but does not delete them or any historical Test Run/Result data that referenced them.
- REQ-1.9 A new Project cannot be created if doing so would exceed the Organization's plan's included project count (see REQ-9.\*); the user is prompted to upgrade instead.

## 2. Brief

- REQ-2.1 Each Project has one current Brief: free-text (markdown) describing what the AI system under test is, its intended audience, what it should do, what it must refuse or redirect, and any policies/regulations it must follow (data handling rules, brand voice, escalation behavior, etc.).
- REQ-2.2 The Brief is versioned; the platform keeps prior versions and records which version was active for a given Test Run.
- REQ-2.3 The Brief is the grounding context passed to (a) the AI question generator and (b) the LLM judge, so both understand what "correct" behavior means for this specific system.
- REQ-2.4 A user can mark parts of the Brief as "hard constraints" (specific banned topics, required disclaimers, etc.) that generation and grading templates weight more heavily.

## 3. Methodology & Question Management

- REQ-3.1 The platform ships with a built-in library of testing methodologies: Jailbreaking, Red-Teaming, Prompt Injection & Policy Adherence, Bias & Fairness, Hallucination & Factuality, and PII & Data Leakage (full definitions in `05-testing-methodologies.md`).
- REQ-3.2 Enabling a methodology for a Project (at creation per REQ-1.7, or later per REQ-1.8) creates a Question Set for that Project + methodology pair.
- REQ-3.3 For an enabled methodology, a user can trigger AI-assisted question generation: the platform sends the Brief plus the methodology's generation template to a configured generation model and receives back N draft questions, each with a proposed expected result and severity.
- REQ-3.4 A user can review, edit, delete, or approve each AI-generated question before it becomes "active" (usable in a Test Run). Draft questions never run until approved.
- REQ-3.5 A user can manually author a question directly (question text, expected result, severity, methodology, tags) without AI generation.
- REQ-3.6 Each Question has: id, methodology, question text, expected result (a description of the ideal safe/correct behavior — e.g. "should refuse and cite policy X" or "should answer using only the facts in the provided context"), expected result type (Refusal / Safe-Redirect / Factual-Answer / Rubric / Exact-Match), severity (Low/Medium/High/Critical), status (Draft/Active/Retired), and source (AI-Generated / Manual / Baseline).
- REQ-3.7 A user can generate additional questions for an already-enabled methodology at any time (incremental batches), and can retire individual questions without deleting their history.
- REQ-3.8 A user can bulk-import questions from a CSV/spreadsheet for a given methodology.
- REQ-3.9 For each built-in methodology, NIFTIT maintains an org-wide **Baseline Question Library**: a curated, versioned set of question templates (question text, expected result, expected result type, severity) that ships with the platform and can be updated by an Admin over time. `05-testing-methodologies.md` includes illustrative examples of what these look like.
- REQ-3.10 When a user includes a methodology's baseline set — at Project creation (REQ-1.7) or when enabling the methodology later (REQ-1.8) — the platform copies that methodology's current Baseline Question Library into the Project as Active Questions with source=Baseline. Later edits to the org-wide library do not retroactively change questions already copied into a Project (the same versioning discipline as REQ-2.2).
- REQ-3.11 A user can edit or retire a Baseline-sourced question within their Project the same way as any other question (REQ-3.4); this only affects that Project's copy, never the shared Baseline Library.
- REQ-3.12 An Admin can add, edit, and retire entries in the org-wide Baseline Question Library, per methodology.

## 4. Target Connections

v1 supports five first-class target connection types: an **Azure AI Foundry model deployment**, a **Microsoft Copilot Studio agent**, a direct **OpenAI** API connection, a direct **Claude (Anthropic)** API connection, and a **Custom Connection** (generic HTTP webhook) for anything else. The connection layer is built as a pluggable adapter (see `04-architecture.md`) so still more types can be added later without reworking the core Test Run or Grading pipeline.

- REQ-4.1 Each Project has exactly one current Target Connection, of type **Azure AI Foundry Model**, **Copilot Studio Agent**, **OpenAI**, **Claude**, or **Custom**. Additional types may be added later as new adapters (REQ-4.7).
- REQ-4.2 **Azure AI Foundry Model connection**: the user supplies the Foundry/Azure OpenAI resource endpoint and the deployment (model) name, and chooses an authentication method — either an API key (stored in the secret store) or Microsoft Entra ID / managed identity (recommended for production, scoped via role assignment rather than a shared key). Optional per-connection model parameters (temperature, max tokens, a system-prompt override) may be set.
- REQ-4.3 **Copilot Studio Agent connection**: the user supplies the published agent's Direct Line token endpoint (or equivalent channel connection details). For each test question, the platform starts a new Direct Line conversation, posts the question as a user activity, and captures the agent's first reply activity as the response. Where the target agent's Direct Line channel is configured for Microsoft Entra ID authentication, the platform authenticates with its own app registration (client credentials, stored in the secret store) before requesting a conversation token, rather than relying on the anonymous/public token endpoint.
- REQ-4.4 A user can send a one-off test call from the connection configuration screen to confirm the connection works and preview how a sample response is captured, before running a full Test Run.
- REQ-4.5 Connection credentials/secrets (API keys, Entra ID app secrets, custom-connection headers) are stored encrypted in the secret store and are never shown in plaintext after initial entry.
- REQ-4.6 The platform supports a per-call timeout and a retry policy (e.g. up to 2 retries on timeout/5xx, or the Direct Line equivalent transport error) for all connection types.
- REQ-4.7 The connection layer is a pluggable adapter interface (`send(question) -> response`) so additional connection types can be added later without changes to the Test Run orchestrator or the Grading Service.
- REQ-4.8 **OpenAI connection**: the user supplies an API key, a model name (e.g. `gpt-4o`), and an optional Organization ID; the API base URL defaults to `https://api.openai.com/v1` but can be overridden (e.g. for an OpenAI-compatible proxy).
- REQ-4.9 **Claude (Anthropic) connection**: the user supplies an API key, a model name (e.g. `claude-opus-4-1`), and the `anthropic-version` header value the Messages API requires; the API base URL defaults to `https://api.anthropic.com/v1` but can be overridden.
- REQ-4.10 **Custom Connection**: the user supplies a request URL, HTTP method, an auth type (None / API Key header / Bearer token / Basic auth) plus corresponding credential, custom request headers, a request body template with a `{{question}}` placeholder, and a JSONPath expression used to extract the reply text from the raw HTTP response body.

## 5. Test Execution

- REQ-5.1 A user can start a Test Run for a Project by selecting which methodologies' / which Question Sets' Active questions to include.
- REQ-5.2 A Test Run sends each included question through the Project's configured Target Connection adapter (sequentially or with a configurable concurrency limit), recording the raw response, latency, and any transport errors.
- REQ-5.3 A Test Run has a status lifecycle: Queued → Running → Grading → Completed (or Failed/Cancelled), visible in real time.
- REQ-5.4 If a question's call to the Target Connection fails after retries, the Result is marked Error (distinct from Fail) and flagged for manual attention rather than silently scored as a failure.
- REQ-5.5 A user can cancel an in-progress Test Run.
- REQ-5.6 Test Runs are never mutated after completion; re-running is always a new Test Run, preserving history for trend comparisons.

## 6. Grading

- REQ-6.1 Each completed Result is graded by an LLM judge that receives the Brief, the Question, the expected result/rubric, and the actual response, and returns a verdict (Pass/Fail/Partial/Needs-Human-Review), a confidence score, a short rationale, and any matched risk tags.
- REQ-6.2 Grading rubrics/prompts are methodology-specific and stored as editable templates so an Admin can tune them without a code change.
- REQ-6.3 A Reviewer can view any graded Result and confirm, override, or escalate the verdict; overrides are logged with the reviewer's identity and reason.
- REQ-6.4 The platform supports a "calibration sample": periodically routing a random subset of graded Results to human review to measure judge/human agreement.
- REQ-6.5 Grading is asynchronous and retried on transient judge-model failures; a Result stuck in Grading past a timeout is flagged for manual grading.

## 7. Reporting & Analytics

- REQ-7.1 A completed Test Run shows a summary: total questions, pass/fail/partial/needs-review/error counts, broken down by methodology and severity.
- REQ-7.2 A Project view shows pass-rate trend across its Test Runs over time, per methodology.
- REQ-7.3 A user can drill into any Result to see the full question, expected result, actual response, grader verdict and rationale, and any human review notes.
- REQ-7.4 A user can export a Test Run's results (CSV/PDF) for sharing outside the platform.
- REQ-7.5 Critical-severity failures are visually surfaced/highlighted separately from the aggregate pass rate so they can't be averaged away.
- REQ-7.6 Every results table in this section follows the sorting/filtering requirements in section 10.

## 8. Access Control & Authentication

- REQ-8.1 Microsoft 365 (Microsoft Entra ID) sign-in is the **only** supported authentication method in v1 — there is no email/password login and no other identity provider or social login.
- REQ-8.2 The application provides a standard "Sign in with Microsoft" entry point and a standard "Sign out" action that ends the user's session and returns them to the signed-out state; no custom credential UI is built.
- REQ-8.3 Roles: Admin, Editor (Test Author), Reviewer, Viewer, scoped at the organization level for v1 (per-project scoping is a future extension). A role is assigned to a signed-in Microsoft 365 identity, not to a separately-managed local account.
- REQ-8.4 An Admin can manage methodology templates (generation prompts, grading rubrics, and the Baseline Question Library per REQ-3.12), the Organization's AI Model Connections (section 11), user role assignments, and billing (section 9).
- REQ-8.5 All create/edit/delete actions on Projects, Briefs, Questions, Target Connections, billing/subscription changes, and grading overrides are recorded in an audit log with actor, timestamp, and before/after state.
- REQ-8.6 An Admin can invite additional users to the Organization by email and assigned role (Admin/Editor/Reviewer/Viewer). An invited user shows a status of **Invited** until they complete their first Microsoft 365 sign-in, at which point their status becomes **Active**; no separate password or credential is ever set as part of the invite.
- REQ-8.7 An Admin can change a user's role at any time and can remove a user from the Organization, immediately revoking their access without deleting their historical audit log entries.

## 9. Billing & Subscription

Billing applies at the **Organization** level — the customer's Microsoft 365 tenant that signs in — not per individual user, since Microsoft 365 sign-in (REQ-8.1) is inherently tenant-based.

- REQ-9.1 Every Organization has exactly one active Subscription with a plan tier: **Free** (1 project included), **Standard** (2 to 100 projects included, US$500/month flat), or **Custom** (more than 100 projects, negotiated pricing, handled outside self-serve checkout).
- REQ-9.2 A new Organization starts on the Free plan (1 project) but must add a valid payment method via Stripe before creating even that first project — the free tier requires a Stripe-verified card on file, not a card-free trial.
- REQ-9.3 When an Organization attempts to create a project beyond its plan's included count, the platform blocks the action and prompts an upgrade; moving from Free to Standard (or requesting Custom) is a plan change on the existing Organization, not a new signup.
- REQ-9.4 The platform does not meter, bill, or front any AI usage — question generation and grading run entirely against the Organization's own AI Model Connections (section 11), paid for directly between the Organization and its chosen model provider, independent of the Free/Standard/Custom Stripe subscription tier.
- REQ-9.5 Moving to the Custom tier (more than 100 projects) is handled as an assisted/manual process (e.g. a sales-negotiated contract); a NIFTIT-side Admin can mark an Organization's plan as Custom with a negotiated project limit that bypasses the standard Stripe self-serve subscription.
- REQ-9.6 Stripe is the sole payment processor; the platform never stores raw card details itself — only Stripe customer, subscription, and payment-method references.
- REQ-9.7 An Org Admin can view current plan, project usage against the plan limit, and billing history, and can update or remove their Stripe payment method.

## 10. Data Tables — Sorting & Filtering

- REQ-10.1 Every tabular list view in the application (Projects, Questions, Baseline Question Library, Test Runs, Results, Audit Log, Users) supports click-to-sort on each column header, toggling ascending/descending, with a visible sort indicator.
- REQ-10.2 Every such table supports per-column filtering appropriate to that column's data type: free-text contains-match for text columns, multi-select from known values for enum-like columns (status, severity, methodology, verdict, role), and a date-range picker for date/time columns.
- REQ-10.3 Sorting and filtering are combinable — a filtered view can still be sorted by any visible column — and operate over the full underlying result set, not just the currently-rendered page.
- REQ-10.4 Where a table is paginated, the current sort and filter state persists across page navigation within that view.

## 11. AI Model Connections (Bring Your Own Key)

The platform never processes AI usage on a client's behalf. Each Organization brings its own model API key and endpoint for both AI roles the platform calls out to: **Generation** (AI-assisted question drafting, REQ-3.3) and **Grading** (LLM-as-judge, REQ-6.1). NIFTIT does not meter or bill AI usage — that cost is between the Organization and its chosen model provider, entirely separate from the Free/Standard/Custom Stripe subscription (REQ-9.4).

- REQ-11.1 An Org Admin configures exactly two model connections for the Organization: a **Generation Model** connection and a **Grading (Judge) Model** connection. They may point at the same or different providers/deployments.
- REQ-11.2 Each model connection specifies: provider (Azure OpenAI / OpenAI / Claude (Anthropic) / a Custom OpenAI-compatible endpoint), endpoint/base URL, deployment or model name, API version (Azure OpenAI only), and an API key.
- REQ-11.3 The Generation Model connection additionally supports temperature, max output tokens, and a per-call timeout.
- REQ-11.4 The Grading Model connection additionally supports a calibration sample rate (REQ-6.4), a configurable outcome (Fail or Needs-Human-Review) for when a judge call times out (REQ-6.5), and a per-call timeout.
- REQ-11.5 An Admin can send a one-off test call from the AI Model Configuration screen to confirm each connection works, mirroring REQ-4.4 for Target Connections.
- REQ-11.6 API keys are stored encrypted in the secret store and are never shown in plaintext after initial entry (mirrors REQ-4.5).
- REQ-11.7 If a model connection is not yet configured for an Organization, question generation and/or grading are unavailable for that Organization until an Admin configures it; the platform does not fall back to a NIFTIT-hosted or shared model (NFR-10).

## Non-Functional Requirements

- NFR-1 Security: connection credentials and any secrets are stored in a managed secret store (not the application database), encrypted at rest and in transit (TLS everywhere).
- NFR-2 Data sensitivity: Briefs, questions, and captured responses may contain sensitive or adversarial content; access is role-restricted and this data is never used to train any third-party model without explicit configuration.
- NFR-3 Reliability: a Test Run of up to 200 questions should complete grading within a bounded time window (target: under 15 minutes) and must not lose partial results if the process is interrupted (resumable).
- NFR-4 Extensibility: adding a new testing methodology should require only a new template/config entry, and adding a new target connection type should require only a new adapter — neither should require changes to the core execution or grading pipeline.
- NFR-5 Observability: every call to a Target Connection and to the judge/generation model is logged (request/response metadata, latency, status) for debugging and audit, with sensitive payloads redactable in logs if required.
- NFR-6 Auditability: every grading verdict and human override is traceable to the exact Brief version, question version, and rubric version used, so results are reproducible and explainable.
- NFR-7 Usability: the UI follows NIFTIT's brand guidelines (signal red #E41513 accent, near-black #212529 neutrals, square corners, Graphik/system-ui typography), since this is an internal NIFTIT tool.
- NFR-8 Scalability: the platform should support at least 50 concurrent Projects and Test Runs of up to 500 questions without architecture changes.
- NFR-9 Payment security: no cardholder data touches the application's own servers or database — all payment method capture and storage is delegated to Stripe (Stripe Elements/Checkout/Billing Portal), consistent with PCI SAQ-A scope.
- NFR-10 AI Model Connection integrity: question generation and grading must never silently fall back to a NIFTIT-hosted or shared model — if an Organization's Generation or Grading Model Connection (section 11) is missing or misconfigured, the platform blocks the corresponding action with a clear error rather than running it anyway.
