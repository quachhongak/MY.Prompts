# Secure Expert Search: Architecture and Implementation Guide (Revised)

## 1. Overview

The expert search page lets users search a list of roughly 50,000 experts stored in a CSV file. The current design requires every user to have read access to that CSV. This document describes a more secure design where only a service account can read the file, and users reach the data through an authenticated Power Automate HTTP endpoint that returns only the matching rows.

## 2. Current vs. Proposed

| Aspect | Current | Proposed |
|---|---|---|
| CSV access | All users have read access | Service account only |
| Data retrieval | Browser reads and parses the full CSV | Flow reads the CSV and returns only matches |
| Data exposure | Entire file readable by any user | Only rows matching a query are returned |
| Caller authentication | SharePoint permissions on the file | Entra ID bearer token on the HTTP trigger |
| Trigger access | Not applicable | Any user in my tenant (or a specific group) |
| Auditability | File-level access only | Flow run history per request |

## 3. Architecture

```mermaid
flowchart LR
    U[User] --> P[SharePoint page<br/>Vue web part]
    P -- 1. Request token --> E[Microsoft Entra ID]
    E -- 2. Access token --> P
    P -- 3. POST with bearer token --> F[Power Automate flow<br/>HTTP trigger]
    F -- 4. Service account connection --> L[(SharePoint library<br/>CSV file)]
    L -- 5. CSV content --> F
    F -- 6. Filtered JSON --> P
```

## 4. Request Sequence

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant P as SharePoint page (Vue)
    participant E as Microsoft Entra ID
    participant F as Power Automate flow
    participant S as SharePoint library

    U->>P: Open page and type search text
    P->>E: Request token for Power Automate service
    E-->>P: Access token (user identity)
    P->>F: POST search request with bearer token
    F->>F: Validate query (length, characters)
    F->>S: Get file content (service account)
    S-->>F: CSV content
    F->>F: Filter rows and cap result count
    F-->>P: 200 with JSON array of matches
    P-->>U: Render results
```

## 5. Components

### 5.1 Document library
- Permissions: service account only. Remove inherited access for all other users and groups.
- Contains the experts CSV file (about 50,000 rows).

### 5.2 Power Automate flow
- Owner: service account.
- Trigger: **When an HTTP request is received**.
- Setting **Who can trigger the flow**: *Any user in my tenant*, or *Specific users in my tenant* (use a security group) for tighter control.
- Connections: SharePoint connection created under the service account.
- License: service account needs Power Automate Premium (HTTP trigger is a premium connector).

### 5.3 Entra ID app registration
- Platform: Single-page application.
- Redirect URIs: the SharePoint page URL(s) hosting the Vue app.
- API permission: delegated permission for the Power Automate service, with admin consent. Confirm the exact permission name in your tenant.
- Not needed if the page is built with SPFx and `AadHttpClient`.

### 5.4 SharePoint page (Vue)
- Acquires a token for the Power Automate service.
- Calls the flow with the user's search text.
- Renders the returned JSON.

## 6. Flow Design

**Request body schema**

```json
{
  "type": "object",
  "properties": {
    "query": { "type": "string" },
    "maxResults": { "type": "integer" }
  },
  "required": ["query"]
}
```

**Suggested actions**

1. Trigger: When an HTTP request is received.
2. Condition: `query` length is at least 2 and at most 100. Otherwise respond 400.
3. Get file content (SharePoint) using the service account connection.
4. Convert CSV to rows. Common options:
   - `split(body('Get_file_content'), decodeUriComponent('%0A'))` then parse columns, or
   - Office Script or a child flow for more reliable CSV parsing (quoted commas).
5. Filter array: keep rows where any searchable field contains the query (use `toLower()` on both sides).
6. Select: map only the fields the page needs (name, expertise, contact).
7. Cap results to `maxResults` (default 25) using `take()`.
8. Response: 200 with JSON array.

**Response example**

```json
[
  { "name": "Jane Doe", "expertise": "Azure Networking", "email": "jane@contoso.com" }
]
```

### 6.1 Scale considerations (50,000 rows)

Parsing and filtering 50,000 lines per request is small enough to test directly. Run a trial and measure end to end time. Target under 10 seconds for acceptable search UX; the synchronous HTTP response limit is about 2 minutes.

If the trial is too slow, alternatives to evaluate:

| Option | Notes |
|---|---|
| Azure Function (HTTP, Entra auth) reading the CSV | Fastest for this size, managed identity for file access, same security model |
| Dataverse table | Supports `contains` search, row-level security, native Power Automate integration |
| Azure AI Search | Best for fuzzy matching and ranking, likely more than needed |
| SharePoint list populated by a recurring sync | Not recommended for this use case: the 5,000 item list view threshold blocks `contains` searches on non-indexed columns, and loading 50,000 items is slow and consumes request limits |
