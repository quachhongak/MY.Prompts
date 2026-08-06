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