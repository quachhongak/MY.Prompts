flowchart LR
    User["User"] --> SPFx["SharePoint SPFx Web Part"]
    SPFx -- Submit NCT ID --> CTAPI["ClinicalTrials.gov API"]
    CTAPI -- Trial data --> App["Custom Application<br>Cloud Foundry"]
    App -- Arms and interventions --> GPTeal["GPTeal Completion API"]
    GPTeal -- Structured JSON --> App
    App -- Generate presentation --> PPT["PowerPoint File"]
    App -- Store trial data --> SPList[("SharePoint List")]
    App -- Store PowerPoint --> Library[("SharePoint Document Library")]
    SPList -- Previous submissions --> SPFx
    Library -- View or download --> SPFx
    CTAPI -- Check last modified date --> App
    App -- Display outdated warning when needed --> SPFx

    style SPFx fill:#C8E6C9
    style CTAPI fill:#FFF9C4
    style App fill:#BBDEFB
    style GPTeal fill:#FFCDD2
    style SPList fill:#C8E6C9
    style Library fill:#C8E6C9

    # Clinical Trial PowerPoint Solution — Simplified Diagram

## Purpose

This diagram provides a simple, client-friendly overview of how the solution works. It focuses on the main user actions, external services, and SharePoint storage without showing lower-level technical details.

## Functional Diagram

```mermaid
flowchart LR

    User["User"] --> SPFx["SharePoint SPFx Web Part"]

    SPFx -->|"Submit NCT ID"| CTAPI["ClinicalTrials.gov API"]
    CTAPI -->|"Trial data"| App["Custom Application<br/>Cloud Foundry"]

    App -->|"Arms and interventions"| GPTeal["GPTeal Completion API"]
    GPTeal -->|"Structured JSON"| App

    App -->|"Generate presentation"| PPT["PowerPoint File"]

    App -->|"Store trial data"| SPList[("SharePoint List")]
    App -->|"Store PowerPoint"| Library[("SharePoint Document Library")]

    SPList -->|"Previous submissions"| SPFx
    Library -->|"View or download"| SPFx

    CTAPI -->|"Check last modified date"| App
    App -->|"Display outdated warning when needed"| SPFx
```

## How the Solution Works

1. The user opens a SharePoint page containing an SPFx web part.
2. The user enters a ClinicalTrials.gov NCT ID.
3. The solution retrieves the clinical trial information from the ClinicalTrials.gov API.
4. A custom application hosted in Cloud Foundry processes the trial data.
5. The application sends the arms and intervention information to the GPTeal Completion API.
6. GPTeal returns structured JSON that is used to prepare the presentation content.
7. The custom application generates a PowerPoint file.
8. Trial information is stored in a SharePoint List, while the PowerPoint file is stored in a SharePoint Document Library.
9. Users can return later to view previous submissions and download existing PowerPoint files.
10. If ClinicalTrials.gov has a newer modification date than the stored record, the SPFx web part displays a warning that the saved information may be outdated.

## Main Components

### SharePoint SPFx Web Part

The SPFx web part is the main user interface. It allows users to submit an NCT ID, review trial information, access previous submissions, and download generated presentations.

### ClinicalTrials.gov API

The ClinicalTrials.gov API provides the source clinical trial information, including the title, summary, arms, interventions, outcomes, and last modified date.

### Custom Cloud Foundry Application

The custom application coordinates the process. It retrieves data, calls the GPTeal API, transforms the response, generates the presentation, and saves the results in SharePoint.

### GPTeal Completion API

The GPTeal Completion API processes selected trial information using a system prompt and returns structured JSON for the presentation.

### SharePoint Storage

A SharePoint List stores the trial records and submission information. A SharePoint Document Library stores the generated PowerPoint files and any supporting output files.

## Demo Message

The solution allows a user to enter an NCT ID in SharePoint and automatically generate a PowerPoint presentation using ClinicalTrials.gov data and GPTeal. The generated information and presentation are saved in SharePoint so they can be reviewed again later.
