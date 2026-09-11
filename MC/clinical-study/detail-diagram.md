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


    # Clinical Trial PowerPoint Solution — Detailed Functional Architecture

## Purpose

This document describes the proposed functional architecture for a SharePoint-hosted solution that retrieves clinical trial information, transforms selected content with GPTeal, generates a PowerPoint presentation, and stores the resulting data and files in SharePoint.

The architecture uses SharePoint Online as the user-facing platform and primary storage location. An SPFx web part provides the user experience, while a custom application hosted in Cloud Foundry performs the server-side processing and integration work.

## Detailed Functional Diagram

```mermaid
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
```

## Architecture Overview

The solution is divided into five main areas:

1. SharePoint user experience and storage.
2. The custom application and workflow orchestration layer.
3. ClinicalTrials.gov integration.
4. GPTeal completion processing.
5. HTML and PowerPoint generation.

SharePoint remains the central location for users. The SPFx web part is deployed to SharePoint and embedded on a modern SharePoint page. Server-side processing is delegated to the Cloud Foundry application because sensitive credentials, AI calls, complex transformations, and PowerPoint generation should not occur directly in client-side SPFx code.

## User Interaction

The user accesses the solution from a SharePoint page and interacts with the SPFx web part.

The web part provides the following capabilities:

- Enter and submit an NCT ID.
- Validate that the NCT ID follows the expected format.
- Display processing status and errors.
- Display retrieved clinical trial information.
- Display previously submitted NCT IDs.
- Open an existing trial record.
- Download the generated PowerPoint presentation.
- Warn the user when saved information may be outdated.
- Optionally allow the user to request regeneration of outdated content.

The SPFx web part should communicate with the custom application through a secured API rather than directly calling GPTeal or performing document generation in the browser.

## SharePoint Components

### SPFx Web Part

The SPFx web part is the presentation layer of the solution. It handles user input and displays results but does not contain confidential API credentials or perform long-running document generation tasks.

Recommended SPFx functions include:

- NCT ID input form.
- Submission validation.
- Loading and processing indicators.
- Trial summary display.
- Previous submission history.
- PowerPoint download links.
- Outdated-data notification.
- Refresh or regeneration action.

### Clinical Trials SharePoint List

The Clinical Trials List stores one primary record for each NCT ID processed by the system.

Recommended columns include:

- **Title:** Trial title or NCT ID.
- **NCTID:** Unique NCT identifier.
- **BriefTitle:** Trial title from ClinicalTrials.gov.
- **Summary:** Trial summary.
- **ArmsAndInterventions:** Original or normalized arms and intervention data.
- **PrimaryOutcomes:** Primary outcomes from ClinicalTrials.gov.
- **ClinicalTrialsModifiedDate:** Last modified date returned by ClinicalTrials.gov.
- **LastRetrievedDate:** Date the system last retrieved the trial.
- **LastGeneratedDate:** Date the PowerPoint was last generated.
- **ProcessingStatus:** Pending, Processing, Completed, Warning, or Failed.
- **PowerPointUrl:** Link to the generated PowerPoint file.
- **GeneratedJsonUrl:** Optional link to the generated JSON file.
- **HtmlUrl:** Optional link to the intermediate HTML file.
- **ErrorMessage:** Processing error details when applicable.

The NCTID column should be treated as a unique identifier to prevent unnecessary duplicate trial records.

### Submission History SharePoint List

The Submission History List tracks user activity separately from the primary clinical trial record. This allows multiple users to submit or access the same NCT ID without duplicating the complete trial data.

Recommended columns include:

- **Title:** Submission reference.
- **SubmittedBy:** SharePoint user who submitted the request.
- **NCTID:** Submitted NCT identifier.
- **SubmissionDate:** Date and time of submission.
- **TrialRecord:** Lookup to the Clinical Trials List.
- **SubmissionStatus:** Requested, Processing, Completed, Existing Record, Warning, or Failed.
- **ActionType:** New submission, Existing record viewed, Refresh requested, or Regeneration requested.

This list supports the user's ability to review previously submitted NCT IDs.

### Generated Documents Library

The Generated Documents Library stores generated files rather than placing large content directly in SharePoint List columns.

The library may contain:

- Generated PowerPoint presentations.
- Structured JSON returned from the completion workflow.
- Intermediate HTML files, when retained for troubleshooting or regeneration.
- Optional processing logs or supporting assets.

Recommended metadata includes:

- NCT ID.
- Document type.
- Generation date.
- ClinicalTrials.gov modified date.
- Processing version.
- Source trial list item ID.

A folder per NCT ID may be used, but metadata-based organization is often more flexible for filtering, retention, and reporting.

## Custom Application in Cloud Foundry

The custom application acts as the application API and workflow orchestrator. It should expose secured endpoints that the SPFx web part can call.

Primary responsibilities include:

- Validate the submitted NCT ID.
- Query SharePoint for existing records.
- Retrieve trial data from ClinicalTrials.gov.
- Compare stored and current modification dates.
- Prepare arms and intervention content for GPTeal.
- Call the GPTeal Completion API.
- Validate and normalize the returned JSON.
- Combine AI-generated content with the original trial information.
- Generate HTML presentation content.
- Convert the HTML into a PowerPoint file.
- Upload generated files to SharePoint.
- Create or update SharePoint List records.
- Return the processing result and document links to the SPFx web part.

The custom application should also handle authentication, authorization, logging, retry logic, and error management.

## ClinicalTrials.gov API Integration

The ClinicalTrials.gov API is the authoritative source for the clinical trial information used by the solution.

The integration retrieves information such as:

- NCT ID.
- Brief or official title.
- Trial summary.
- Arms.
- Interventions.
- Primary outcomes.
- Last modified date.

The custom application should normalize the ClinicalTrials.gov response into an internal data structure before sending selected fields to GPTeal or storing them in SharePoint.

## GPTeal Completion Processing

Only the content that requires AI-based transformation should be sent to the GPTeal Completion API. Based on the current requirements, this primarily includes arms and interventions.

The completion process is as follows:

1. The custom application extracts the relevant arms and intervention information.
2. The application applies a predefined system prompt.
3. The request is sent to the GPTeal Completion API.
4. GPTeal processes the content using its custom language model.
5. GPTeal returns a completion response.
6. The Cloud Foundry application validates that the response follows the required JSON structure.
7. Invalid or incomplete responses are rejected, retried, or recorded as processing errors.
8. The validated JSON is combined with the remaining ClinicalTrials.gov information.

The system prompt should define the expected JSON schema, content transformation rules, terminology, formatting requirements, and restrictions against inventing unsupported clinical information.

## Presentation Generation

After the trial information and GPTeal response are combined, the application prepares the presentation content.

The generation process includes:

1. Map trial data and transformed JSON to a presentation template.
2. Generate structured HTML using the required layout and styling.
3. Convert the HTML into a PowerPoint document.
4. Validate that the PowerPoint was generated successfully.
5. Upload the PowerPoint to the SharePoint Document Library.
6. Store the PowerPoint URL in the Clinical Trials List.
7. Return the file link to the SPFx web part.

The HTML may be temporary or retained in the SharePoint Document Library for troubleshooting and future regeneration.

## New NCT ID Workflow

When a user submits an NCT ID that is not already stored:

1. The SPFx web part sends the NCT ID to the custom application.
2. The custom application validates the NCT ID.
3. The application searches the Clinical Trials List.
4. No matching record is found.
5. The application calls the ClinicalTrials.gov API.
6. Trial data is retrieved and normalized.
7. Arms and interventions are sent to the GPTeal completion application.
8. GPTeal returns structured JSON.
9. The application validates and combines the data.
10. HTML presentation content is generated.
11. The HTML is converted to PowerPoint.
12. The trial record is saved in the Clinical Trials List.
13. The generated files are uploaded to the Document Library.
14. A user submission record is added to the Submission History List.
15. The SPFx web part displays the trial information and PowerPoint download link.

## Existing NCT ID Workflow

When a user submits an NCT ID that already exists in SharePoint:

1. The application retrieves the existing Clinical Trials List record.
2. The application calls ClinicalTrials.gov to obtain the current last modified date.
3. The stored and current modification dates are compared.
4. If the dates match, the existing information and PowerPoint are returned.
5. A new Submission History record may be created to track the user's access.
6. The SPFx web part displays the stored information and presentation link.

This prevents unnecessary GPTeal calls and PowerPoint regeneration when the source data has not changed.

## Outdated Data Workflow

If the current ClinicalTrials.gov modified date differs from the date stored in SharePoint, the solution considers the saved information potentially outdated.

The recommended behavior is:

1. Continue displaying the existing stored trial information.
2. Continue making the existing PowerPoint available.
3. Display a visible warning that the source record has changed.
4. Show the stored retrieval or generation date.
5. Optionally show the current ClinicalTrials.gov modified date.
6. Allow an authorized user to refresh the record and regenerate the PowerPoint.

The warning should make clear that the saved presentation may not include the latest ClinicalTrials.gov updates.

## Data Storage Summary

| Information | Storage Location |
|---|---|
| NCT ID and trial metadata | Clinical Trials SharePoint List |
| ClinicalTrials.gov modified date | Clinical Trials SharePoint List |
| Processing and generation status | Clinical Trials SharePoint List |
| User submission history | Submission History SharePoint List |
| Generated structured JSON | SharePoint Document Library |
| Intermediate HTML | SharePoint Document Library or temporary application storage |
| Generated PowerPoint | SharePoint Document Library |
| PowerPoint link | Clinical Trials SharePoint List |

## Security Considerations

The SPFx web part is client-side code, so confidential credentials should never be embedded in the web part bundle.

The custom application should manage:

- GPTeal API credentials.
- ClinicalTrials.gov integration logic.
- SharePoint application credentials or delegated access.
- Document generation libraries.
- Server-side validation.
- API authorization.
- Logging and auditing.

Access to the SPFx web part, SharePoint Lists, and Document Library should follow existing SharePoint permissions. The custom API should verify the identity and authorization of the requesting user before returning trial data or generated documents.

## Operational Considerations

The following operational capabilities are recommended:

- Processing status tracking.
- Retry handling for temporary API failures.
- Timeout management for GPTeal calls.
- JSON schema validation.
- Duplicate submission prevention.
- File naming standards based on NCT ID.
- Versioning in the SharePoint Document Library.
- Error logging with correlation IDs.
- Monitoring of failed presentation generation.
- Configurable system prompts and presentation templates.

## Example File Naming Convention

Generated files may follow a predictable naming convention:

- `NCT01234567-Presentation.pptx`
- `NCT01234567-GeneratedContent.json`
- `NCT01234567-Presentation.html`

If multiple versions are retained, a generation timestamp or version number can be included.

## Client Summary

The proposed solution uses SharePoint as the central workspace for users and document storage. Users interact with an SPFx web part to submit NCT IDs, review trial information, access previous submissions, and download generated PowerPoint presentations.

A custom application hosted in Cloud Foundry performs the external API calls, GPTeal processing, content transformation, and PowerPoint generation. SharePoint Lists store the trial metadata and submission history, while a SharePoint Document Library stores the generated presentation and supporting files.

The solution avoids unnecessary regeneration by reusing existing records when the ClinicalTrials.gov last modified date has not changed. When the source record has been updated, the user is warned that the stored information and PowerPoint may be outdated and can be refreshed when appropriate.
