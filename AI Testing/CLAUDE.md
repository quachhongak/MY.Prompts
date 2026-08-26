# CLAUDE.md — Build Instructions for the AI Internal Testing Platform

This file is meant to be dropped into (or referenced by) the Claude Code project that will build this platform. It condenses the other documents in this folder into an actionable build plan. **Check `CHANGELOG.md` first** — it records the history of requirement changes Khoa has requested, so you know whether anything here has since been superseded. Read the companion docs for full detail:

- `01-product-brief.md` — why this exists, who it's for, what "done" looks like for v1
- `02-requirements.md` — functional (REQ-*) and non-functional (NFR-*) requirements
- `03-data-model.md` — entities, relationships, ERD
- `04-architecture.md` — component diagram, Azure-aligned stack, integration + grading sequence diagrams
- `05-testing-methodologies.md` — the six built-in methodology definitions, with illustrative baseline questions

## What this is

An internal NIFTIT web app where a user creates a Project — targeting either an Azure AI Foundry model deployment or a Microsoft Copilot Studio agent — writes a Brief describing that system, selects one or more testing methodologies at creation (jailbreaking, red-teaming, prompt injection & policy adherence, bias & fairness, hallucination & factuality, PII & data leakage) with the option to seed each from NIFTIT's baseline question library, generates or authors additional Questions with expected results, runs those Questions against the target connection, and gets each Result graded by an LLM judge — with reporting on pass rates over time. Access is via Microsoft 365 sign-in only, and the product is sold on a Free / Standard ($500/mo) / Custom pricing model billed through Stripe.

## Tech stack (decided — see `04-architecture.md` for rationale)

- Frontend: React + Next.js, MSAL for Entra ID auth (the *only* sign-in method), a shared sortable/filterable data-grid component for every table (REQ-10.*), NIFTIT brand styling (signal red #E41513, deeper red #B01917 for gradients/hero, near-black #212529, body text #161616, backgrounds white/#F4F4F4, square corners — no border-radius, Graphik or system-ui typography).
- Backend: ASP.NET Core Web API (preferred given the Microsoft-aligned stack) or Node/NestJS — pick one and stay consistent; do not mix.
- Async orchestration: Azure Durable Functions or a Service-Bus-backed worker for Test Run execution and grading.
- Database: Azure SQL Database, schema per `03-data-model.md` (now includes Organization and Subscription for billing).
- Secrets: Azure Key Vault for target-connection credentials (Foundry API keys, Copilot Studio app-registration secrets) and model API keys — never store raw secrets in SQL.
- AI: Azure OpenAI Service for both question generation and LLM-as-judge grading.
- Auth: Microsoft Entra ID only — no email/password, no other identity provider. Roles: Admin/Editor/Reviewer/Viewer.
- Billing: Stripe (Checkout/Billing Portal + webhooks) for Free/Standard/Custom plan enforcement and AI-credit metering.

## Suggested phased build plan

**Phase 0 — Scaffolding**: repo setup; Azure SQL schema migration for the entities in `03-data-model.md`, including Organization and Subscription; Entra ID auth wired end-to-end as the sole login method (sign-in + sign-out + role claim); a Stripe customer is created for a new Organization as part of its first sign-in/setup; empty Project CRUD screens built on the shared sortable/filterable table component from day one (REQ-10.*), since it's a cross-cutting convention every later screen depends on.

**Phase 1 — MVP core loop (no AI generation/grading yet)**: create Project with methodology selection + per-methodology baseline-question toggle at creation (REQ-1.7); build the Azure AI Foundry Model connection adapter first (simpler REST + API-key/Entra auth), then the Copilot Studio Agent adapter (Direct Line); manually author Questions and load a starter Baseline Question Library for at least Jailbreaking and PII & Data Leakage; run a Test Run against the configured connection and store raw responses; manual pass/fail grading by a Reviewer only; enforce the Free-plan 1-project limit and require a verified Stripe payment method before the first project can be created (REQ-9.2), even though full billing isn't wired yet.

**Phase 2 — AI-assisted generation & grading, full billing**: implement the Question Generation Service (REQ-3.3) and the Grading Service / LLM-judge (REQ-6.1–6.2) against Azure OpenAI; wire in all six methodologies' templates and baseline libraries from `05-testing-methodologies.md`; add the draft-review-approve flow for generated questions (REQ-3.4); meter AI-credit consumption per generation call against the Organization's billing period (REQ-9.4, NFR-10); implement the full Stripe subscription lifecycle (Standard-plan checkout, webhook-driven Subscription sync, project-limit enforcement at the 2–100 boundary, Custom-tier manual override per REQ-9.5).

**Phase 3 — Reporting & trust**: pass-rate trend views (REQ-7.*), reviewer override + audit log (REQ-6.3, REQ-8.5), calibration sampling for judge/human agreement (REQ-6.4).

**Phase 4 — Hardening & extensibility**: bulk import (REQ-3.8), concurrency-tuned Test Runs (REQ-5.2), Admin UI for editing methodology templates and the Baseline Question Library (REQ-3.12, NFR-4), export (REQ-7.4), and — behind the pluggable connection interface established in Phase 1 — additional target connection types (e.g. a generic webhook) as needed.

## Definition of done for MVP (end of Phase 2)

A user can, without touching code or the database directly: sign in with Microsoft 365, set up a Stripe payment method, create a Project targeting either an Azure AI Foundry model or a Copilot Studio agent, write a Brief, select methodologies (optionally seeded with baseline questions) at creation, generate and approve AI-assisted questions, run a Test Run, see every Result auto-graded with a rationale, view a pass/fail summary sortable and filterable by any column, and sign out.

## Conventions for the coding agent

- Treat `02-requirements.md`'s REQ-*/NFR-* IDs as acceptance criteria — reference them in PR descriptions and tests where practical.
- Target connections are implemented as adapters behind a single interface (`04-architecture.md`); Azure AI Foundry Model and Copilot Studio Agent are the two v1 adapters — do not hardcode assumptions about either into the Test Run orchestrator or the Grading Service.
- Methodology behavior (generation prompts, grading rubrics) and the Baseline Question Library belong in data, not application code, per NFR-4.
- Every Question always has an explicit `expected_result` and `severity` — do not add an "ungraded" question type.
- Secrets never appear in the database, logs, or API responses in resolved form — only `secret_ref` pointers to Key Vault.
- Auth is Microsoft 365 / Microsoft Entra ID only — do not add email/password fields or any other identity provider.
- Every list/table view must use the shared sortable + filterable table component (REQ-10.*) — do not build one-off tables.
- Billing and plan-limit checks happen server-side on every project-creation and generation-call path, never only in the UI.
- No cardholder data touches application code or storage — always go through Stripe's hosted components (NFR-9).
- UI must follow NIFTIT brand: signal red #E41513 primary, near-black #212529 secondary, square corners (border-radius: 0), no rounded buttons, no gradient-filled buttons (solid or outlined only).

## Open questions to confirm with the product owner before/while building

- Exact Entra ID tenant/app registration details and how role claims will be issued.
- Whether v1 needs per-project role scoping or org-wide roles are acceptable (requirements assume org-wide for v1).
- Default question-count-per-generation-batch and default concurrency limit for Test Runs.
- Data retention policy for Briefs/Questions/Results (how long adversarial test content is kept).
- Per-target-agent Copilot Studio Direct Line configuration — specifically, whether Entra ID authentication is enabled on each agent's channel, or the anonymous token endpoint must be used — needs confirming per agent with whoever manages that Copilot Studio environment.
- Behavior when an Organization's monthly AI-credit allowance is exhausted mid-period: block further generation, or allow overage billing? Not yet specified.
- Exact Custom-tier (100+ projects) sales/contracting workflow — who creates the Custom subscription record and where the negotiated terms are documented — beyond "an Admin can mark it Custom."
