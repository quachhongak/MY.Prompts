# AI Internal Testing Platform — Planning Docs

This folder contains the requirements, data model, architecture, and build instructions for the AI Internal Testing Platform, produced for eventual use as context/instructions for the coding Claude Code project.

**Start with `CHANGELOG.md`** if you've been here before — it records what Khoa last requested and what changed as a result, so you're always working from the latest intent.

Read in this order:

1. `CHANGELOG.md` — history of requirement changes, newest first
2. `01-product-brief.md` — vision, users, goals, non-goals, success metrics
3. `02-requirements.md` — functional (REQ-_) and non-functional (NFR-_) requirements
4. `03-data-model.md` — entities, relationships, ERD (mermaid)
5. `04-architecture.md` — Azure-aligned system architecture, integration patterns, sequence diagrams (mermaid)
6. `05-testing-methodologies.md` — the six built-in test methodology definitions, each with illustrative baseline questions
7. `06-database-schema.md` — physical database schema (tables, columns, keys, constraints, indexes) and the canonical ERD (mermaid)
8. `CLAUDE.md` — condensed build instructions / phased plan meant to seed the coding project

## Key decisions so far

- **Target connections (v1)**: Azure AI Foundry model deployments, Microsoft Copilot Studio agents, direct OpenAI and Claude (Anthropic) API connections, and a Custom Connection (generic HTTP webhook) are the five first-class connection types a project can be tested against; the connection layer is a pluggable adapter so more types can be added later.
- **Baseline questions**: each methodology ships with a NIFTIT-curated baseline question set; a user chooses per methodology whether to include it when creating a project.
- **Methodology selection**: chosen at project creation, and can be changed (added or removed) afterward.
- **Grading**: LLM-as-judge, with human review/override supported.
- **Authentication**: Microsoft 365 (Microsoft Entra ID) sign-in is the _only_ supported login method, with standard sign-in/sign-out. An Admin can invite additional users by email and role; invited users show status Invited until their first sign-in.
- **AI model connections**: bring-your-own-key — every Organization configures its own Generation Model connection and Grading (Judge) Model connection (Azure OpenAI, OpenAI, Claude/Anthropic, or a Custom OpenAI-compatible endpoint). NIFTIT never processes or meters AI usage on the client's behalf; see `02-requirements.md` section 11.
- **Pricing & billing**: Free (1 project) / Standard ($500/month, 2-100 projects) / Custom (100+ projects); Stripe is the sole payment processor, required even for the Free tier. Billing is entirely independent of AI usage.
- **Tables**: every tabular view in the app supports column-header sorting and per-column filtering.
- **Stack**: Azure-aligned (Azure SQL, Azure OpenAI/Foundry, Azure Key Vault, Microsoft Entra ID), given NIFTIT's Microsoft 365 / enterprise IT consulting focus.
- **Hosting**: the entire solution runs on Azure end-to-end — App Service (web app + API), Durable Functions (async Test Run execution + grading, chosen specifically for its checkpointed/resumable fan-out/fan-in model), Azure SQL Database, Service Bus, Key Vault, and Blob Storage, all VNet-integrated with Private Endpoints and fronted by Azure Front Door. See `04-architecture.md` for the full deep-dive and deployment diagram.

These docs are planning artifacts, not code. They are written so they can be handed to a coding Claude project as grounded instructions.
