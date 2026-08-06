# SharePoint Prompt Advisor Chatbot — POC Brief (RAG GPTeal) — Rev 2

**Prepared:** 2026-08-05 | **Status:** Draft for client review

## Client Requirement
SharePoint list stores prompts with an approval workflow (Status = Approved). Client wants a chatbot on the SharePoint site to recommend the best approved prompt for a user's task. No Copilot licensing.

## Confirmed Assumptions (from client answers, 2026-08-05)
- Volume: few hundred prompts, staying under 1,000. Metadata: title, prompt name, use case, target tool.
- Access: all approved prompts open to all chatbot users — no audience/row-level permission trimming needed (POC or full solution).
- Sync cadence: daily batch refresh preferred (not event-driven) — simplifies to one scheduled job.
- Conversation model: multi-turn memory scoped in for POC, but tentative — client still wants to discuss with their client before finalizing.
- Network/credentials: no additional network setup needed; client owns GPTeal API credentials.
- Identity: not needed for POC use; open question to client whether per-user logging is wanted for governance.
- System prompt governance: client wants MCS to own ongoing system prompt updates post-launch — recommend a retainer model, not a one-time phase.
- Rollout footprint: one site, one list, for POC.

## Still Open (send back to client)
- Confirm whether per-user query logging is wanted for governance/compliance.
- Confirm multi-turn conversational memory is truly required for POC vs. deferred.

## Architecture Refinements (unchanged from Rev 1 except sync cadence)
- Upsert/removal logic on the daily sync job (not append-only).
- Backend proxy (Azure Function/APIM) between SPFx and GPTeal — never call GPTeal directly from browser.
- System prompt guardrails: answer only from approved content, cite source + link, graceful no-match handling.
- Hybrid retrieval (metadata filter on use case/tool + vector search).
- Multi-turn context handling — dependency: confirm GPTeal API supports conversation history natively, else MCS manages/re-injects context.
- Telemetry from day one.

## Solution Diagram

```mermaid
flowchart TB
    subgraph SP["SharePoint Site"]
        List[("Prompt List<br/>Status: Draft -&gt; Approved")]
        User(["User"])
        Webpart["SPFx Chat Webpart"]
    end

    subgraph Sync["Daily Sync Pipeline (scheduled)"]
        Job["Sync Job<br/>Power Automate / Azure Function<br/>upsert on edit, remove on unapprove/delete"]
    end

    subgraph GPTeal["RAG GPTeal"]
        Ingest["Ingestion API<br/>(vectorize + store)"]
        VectorDB[("Vector Store<br/>+ metadata: title, use case, tool")]
        Query["Query API<br/>(retrieval + system prompt)"]
    end

    subgraph Backend["Backend Proxy"]
        Proxy["Azure Function / APIM<br/>auth, session/context, logging"]
        Logs[("App Insights<br/>Query / Response Log")]
    end

    List -- "Approved items" --> Job
    Job -- "push content + metadata" --> Ingest
    Ingest --> VectorDB

    User --> Webpart
    Webpart -- "question + session id" --> Proxy
    Proxy -- "auth'd request" --> Query
    Query -- "vector + metadata search" --> VectorDB
    Query -- "recommended prompt(s) + citation" --> Proxy
    Proxy -- "answer" --> Webpart
    Webpart --> User
    Proxy -.-> Logs

    classDef sharepoint fill:#E8F0FE,stroke:#1F3864,stroke-width:1px,color:#1F3864;
    classDef sync fill:#FCEEDD,stroke:#B7791F,stroke-width:1px,color:#7B4B0D;
    classDef gpteal fill:#E2EFDA,stroke:#2E7D32,stroke-width:1px,color:#1B5E20;
    classDef backend fill:#F2F2F2,stroke:#595959,stroke-width:1px,color:#333333;

    class List,User,Webpart sharepoint;
    class Job sync;
    class Ingest,VectorDB,Query gpteal;
    class Proxy,Logs backend;
```

Delivered to client as `solution-diagram.mermaid` on 2026-08-05.

## Success Measurement Recommendation (Q8)
Fixed test-query set (~15–25 real-world queries) + manual pass/fail scoring by 2–3 client stakeholders during UAT, aggregated into a relevance rate (target 80%+). Lowest-effort, defensible, reuses UAT effort already scoped. Automated/LLM-as-judge scoring is a Phase 2+ consideration once more query data exists.

## POC Scope
**In scope:** single site/list, daily sync with upsert/removal, backend proxy, SPFx chat webpart with multi-turn context (tentative), guarded system prompt, basic telemetry, test-query-set UAT.

**Out of scope:** multi-site/list rollout, multi-language, per-user identity logging (unless confirmed), analytics dashboard, permission trimming (confirmed unnecessary), Teams/mobile, load/HA testing, full WCAG audit, CI/CD pipeline.

## Estimates (Rev 2)
**POC:** ~27–40 person-days (~5.5–8 person-weeks), 4–6 calendar weeks, 2–3 person team. Illustrative cost at $150–200/hr: ~$32K–$64K (pending actual rate card).

**Full solution (phased):**
- Phase 1 (POC): 27–40 days, 4–6 wks
- Phase 2 (harden — analytics dashboard, CI/CD, security review, support runbook; permission trimming dropped, confirmed unneeded): 16–24 days, 3–4 wks
- Phase 3 (scale — multi-site, multi-language, Teams, load testing, accessibility): 40–60 days, 6–8 wks
- **Total: ~83–124 person-days, ~4–5 months**

**Ongoing support:** recommend a monthly retainer for system prompt tuning/maintenance post-launch (client explicitly wants MCS to own this) — scope/cadence to be defined post-POC once usage data exists.

## Key Risks
- GPTeal conversation-history/API support for multi-turn is unconfirmed — needed before backend design finalizes.
- Retrieval quality on short templated prompts unproven at this corpus size (POC's tuning workstream de-risks this).
- Multi-turn scope is tentative — if descoped, SPFx/prompt-tuning effort drops.

## Deliverables
- Rev 1 (initial): `SharePoint_Prompt_Chatbot_POC_Brief.docx` (delivered 2026-08-05)
- Rev 2 (updated with client answers): `SharePoint_Prompt_Chatbot_POC_Brief.md` (delivered 2026-08-05) — default format now Markdown per client preference (see working-preferences.md)
- Solution architecture diagram: `solution-diagram.mermaid` (delivered 2026-08-05)