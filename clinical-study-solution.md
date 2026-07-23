flowchart LR

    %% =====================================================
    %% USER AND SHAREPOINT
    %% =====================================================
    subgraph SharePoint["SharePoint Online"]
        User["User"]

        SPFx["SPFx Web Part<br/><br/>• Submit NCT ID<br/>• View trial information<br/>• View previous submissions<br/>• Download PowerPoint<br/>• Display outdated-data warning"]

        TrialList[("Clinical Trials List<br/><br/>• NCT ID<br/>• Trial title<br/>• Summary<br/>• Arms and interventions<br/>• Primary outcomes<br/>• CT.gov modified date<br/>• Processing status<br/>• PowerPoint URL")]

        SubmissionList[("Submission History List<br/><br/>• User<br/>• NCT ID<br/>• Submission date<br/>• Processing status<br/>• Trial record reference")]

        DocumentLibrary[("Generated Documents Library<br/><br/>• PowerPoint files<br/>• Generated JSON<br/>• Optional HTML output")]

        User -->|"Access SharePoint page"| SPFx
        SPFx -->|"Search NCT ID"| TrialList
        SPFx -->|"Retrieve user history"| SubmissionList
        SPFx -->|"Retrieve generated presentation"| DocumentLibrary
    end

    %% =====================================================
    %% APPLICATION SERVICES
    %% =====================================================
    subgraph Application["Application Services"]
        Backend["Application API / Orchestrator<br/><br/>• Validate NCT ID<br/>• Coordinate API requests<br/>• Process trial information<br/>• Manage generation workflow"]

        Existing{"NCT ID already<br/>stored?"}

        Compare{"Stored CT.gov modified date<br/>matches current date?"}

        Transform["Combine and Transform Data<br/><br/>• Trial metadata<br/>• AI-generated JSON<br/>• Presentation content"]

        HTML["Generate Presentation HTML"]

        PPT["Convert HTML to PowerPoint"]
    end

    SPFx -->|"Submit NCT ID"| Backend
    Backend --> Existing
    Existing -->|"Check stored record"| TrialList

    %% =====================================================
    %% CLINICALTRIALS.GOV
    %% =====================================================
    subgraph ClinicalTrials["ClinicalTrials.gov"]
        CTAPI["ClinicalTrials.gov API"]

        CTData["Clinical Trial Data<br/><br/>• Title<br/>• Summary<br/>• Arms<br/>• Interventions<br/>• Primary outcomes<br/>• Last modified date"]
    end

    %% =====================================================
    %% EXISTING TRIAL WORKFLOW
    %% =====================================================
    Existing -->|"Yes"| CTAPI
    CTAPI -->|"Current last modified date"| Compare
    TrialList -->|"Stored last modified date"| Compare

    Compare -->|"Dates match"| StoredResult["Use Existing Stored Information"]
    StoredResult --> TrialList
    StoredResult --> DocumentLibrary
    StoredResult -->|"Return trial data and PowerPoint"| SPFx

    Compare -->|"Dates differ"| Warning["Return Existing Information<br/>with Outdated-Data Warning"]
    Warning -->|"Stored trial and PowerPoint remain available"| SPFx
    Warning -->|"Refresh or regenerate trial"| CTAPI

    %% =====================================================
    %% NEW OR REFRESHED TRIAL WORKFLOW
    %% =====================================================
    Existing -->|"No"| CTAPI
    CTAPI --> CTData
    CTData --> Backend

    %% =====================================================
    %% AI COMPLETION SERVICES
    %% =====================================================
    subgraph CloudFoundry["Cloud Foundry"]
        CompletionApp["Custom Completion Application<br/><br/>• Receives arms and interventions<br/>• Applies system prompt<br/>• Validates structured response"]

        SystemPrompt["System Prompt<br/><br/>Content transformation<br/>and JSON instructions"]

        CompletionApp -->|"Completion request"| GPTealAPI
        SystemPrompt --> CompletionApp
    end

    subgraph GPTeal["GPTeal AI Platform"]
        GPTealAPI["GPTeal Completion API"]
        LLM["GPTeal Custom LLM"]

        GPTealAPI --> LLM
        LLM -->|"Completion response"| GPTealAPI
    end

    Backend -->|"Send arms and interventions"| CompletionApp
    GPTealAPI -->|"Custom structured JSON"| CompletionApp
    CompletionApp -->|"Validated JSON response"| Transform

    %% =====================================================
    %% DOCUMENT GENERATION AND STORAGE
    %% =====================================================
    CTData --> Transform
    Transform --> HTML
    HTML --> PPT

    Transform -->|"Save processed trial metadata"| TrialList
    Transform -->|"Save generated JSON"| DocumentLibrary
    HTML -->|"Optionally save HTML"| DocumentLibrary
    PPT -->|"Save PowerPoint"| DocumentLibrary

    Backend -->|"Create submission record"| SubmissionList
    PPT -->|"Return presentation URL"| Backend
    Backend -->|"Return trial information and status"| SPFx

    %% =====================================================
    %% SUBMISSION HISTORY
    %% =====================================================
    SPFx -->|"Display submitted NCT IDs"| SubmissionList
    SubmissionList -->|"Selected trial reference"| TrialList
    TrialList -->|"Trial information"| SPFx
    DocumentLibrary -->|"PowerPoint download link"| SPFx