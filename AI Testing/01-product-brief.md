# AI Internal Testing Platform — Product Brief

## Problem

NIFTIT and its clients build AI-powered assistants and agents (chatbots, copilots, custom GPT-style tools) that need to be evaluated before and after release for safety, correctness, and policy compliance. Today this testing is manual and ad hoc: someone writes a handful of prompts, runs them by hand against the AI system, and eyeballs the responses. There is no repeatable, auditable way to test whether an AI system responds correctly and safely across a broad set of adversarial and functional scenarios, or to track whether quality regresses across releases.

## Vision

A single internal platform where a NIFTIT team member can register an AI system as a "Project" — targeting an **Azure AI Foundry model deployment**, a **Microsoft Copilot Studio agent**, a direct **OpenAI** or **Claude (Anthropic)** API connection, or a **Custom Connection** to any other HTTP-reachable system — describe what it is supposed to do (its "Brief"), select one or more testing methodologies (jailbreaking, red-teaming, bias & fairness, hallucination & factuality, PII & data leakage, prompt injection & policy adherence), and have the platform generate — or let a human author, or pull from a NIFTIT-curated baseline set — a battery of test questions with expected results. The platform then sends each question to the target AI system through the configured connection, captures the response, grades it automatically (with a human-review option), and reports pass/fail results and trends over time.

## Primary users

- **Test Author / AI Engineer** — creates projects, writes briefs, curates/generates question sets, configures the target connection.
- **Reviewer / QA Lead** — reviews graded results, overrides grader verdicts, signs off on a test run.
- **Admin** — manages users (including inviting new team members), methodology templates, the baseline question library, the Organization's own AI Model Connections (bring-your-own-key generation and grading models), and billing.
- **Viewer / Stakeholder** (client or internal leadership) — reads reports and trends, no edit access.

## Goals (v1)

1. Let a user create a Project, choose which of the five v1 connection types it targets (Azure AI Foundry Model, Copilot Studio Agent, OpenAI, Claude, or Custom Connection), and configure that connection.
2. Let a user write a Brief describing the AI system under test.
3. Let a user pick one or more testing methodologies at project creation (and change that selection later), each optionally seeded with NIFTIT's baseline question set, and/or generate additional questions via AI, and/or author questions manually — every question carries an explicit expected result.
4. Run a test: send every active question to the configured connection and capture the response.
5. Grade each response automatically using an LLM-as-judge, with the option for a human reviewer to confirm or override.
6. Summarize pass/fail rates by methodology, severity, and run, and let results be compared across runs over time.
7. Support NIFTIT's commercial model: a free single-project tier, a paid multi-project tier billed through Stripe, and custom pricing at scale.

## Non-goals (v1)

- Fine-tuning or retraining the target AI model.
- Automatically fixing/patching the AI system under test.
- Real-time/production traffic monitoring — this is a pre-release / periodic testing tool, not live guardrails.
- Public-facing or multi-tenant SaaS packaging beyond the pricing tiers described below — this is an internal NIFTIT tool first, extendable to client-facing use later.
- Target connection types beyond the five v1 adapters (Azure AI Foundry, Copilot Studio, OpenAI, Claude, Custom Connection) — anticipated for a later release as needed; the architecture should not make adding them hard.

## Success metrics

- Time to stand up a new project's first test run: under 30 minutes.
- More than 80% of AI-generated questions require no manual edit before use.
- LLM-judge verdict agrees with human reviewer on more than 85% of a periodic calibration sample.
- Regression visibility: a team can see pass-rate trend across at least the last 10 runs for a project.

## Packaging & pricing (v1)

- **Free** — 1 project included; requires a verified Stripe payment method on file before that project can be created.
- **Standard** — US$500/month, 2 to 100 projects included.
- **Custom** — more than 100 projects, negotiated pricing handled outside self-serve checkout.

AI usage is never metered or billed by NIFTIT: every Organization brings its own API key and endpoint for both the generation and grading (judge) models (`02-requirements.md` section 11), so plan pricing above is unrelated to how much question generation or grading a team runs.

See `02-requirements.md` section 9 for the full billing behavior, and `03-data-model.md` for how plans are modeled.

## Key terminology

- **Project** — the AI system under test, plus its configuration.
- **Brief** — the description of what the AI system is, what it should and shouldn't do, its audience, and any policies it must follow. Grounds both AI-generated questions and the grader.
- **Target Connection** — the specific Azure AI Foundry model deployment, Copilot Studio agent, OpenAI/Claude API connection, or Custom Connection a Project is configured to test against.
- **Methodology** — a category of testing (e.g., Jailbreaking). Ships with a generation template, a grading rubric, and a baseline question set.
- **Baseline Question** — a question copied from NIFTIT's curated, methodology-specific library into a Project, as opposed to one that was AI-generated or manually authored.
- **Question** — a single test case: prompt text, expected result, methodology, and severity.
- **Test Run** — one execution of a set of questions against the configured Target Connection, producing Results.
- **Result** — a graded outcome for one Question in one Test Run.
- **Organization** — the Microsoft 365 tenant a user signs in with; billing and plan limits apply at this level.
