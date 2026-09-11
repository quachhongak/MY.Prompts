# MCS.ActionMemo – Action Memo / Doc Type 2 Technical Documentation

## 1. Scope

This document covers the two SPFx web parts that operate together as the **Action Memo / Doc Type 2 solution**:

- `src/webparts/actionMemoForm`
- `src/webparts/doctype2Table`

The form web part is responsible for creating, editing, reviewing, approving, rejecting, printing, and attaching files to Action Memo records. The table web part provides list/search access to one or more backing SharePoint lists and links users into the form.

---

## 2. Architecture

### 2.1 Technology stack

- SharePoint Framework (SPFx)
- React
- TypeScript
- Fluent UI
- PnPjs / `@pnp/sp`
- PnP SPFx Property Controls
- SharePoint lists as the data store
- SharePoint list item attachments for uploaded files

### 2.2 Main components

| Component                   | Responsibility                                                     |
| --------------------------- | ------------------------------------------------------------------ |
| `ActionMemoFormWebPart.ts`  | SPFx web part bootstrap and property-pane configuration            |
| `ActionMemoForm.tsx`        | Main form UI, validation, permissions, workflow and approval logic |
| `ActionMemoService.ts`      | CRUD and attachment access to SharePoint                           |
| `ConfirmationLogService.ts` | Approval audit trail and rejection/resubmission batches            |
| `Doctype2TableWebPart.ts`   | Table web part bootstrap/configuration                             |
| `Doctype2Table.tsx`         | Search, filtering, listing, navigation, deletion and pagination    |
| `actionMemo.ts`             | TypeScript model/schema                                            |

---

## 3. SharePoint Data Model

The main Action Memo record maps to the following SharePoint fields.

| Application field                 | SharePoint field                  | Type / behavior             |
| --------------------------------- | --------------------------------- | --------------------------- |
| `activityName`                    | `Title`                           | Text                        |
| `documentType`                    | `DocumentType`                    | Text/choice                 |
| `dateOfRequest`                   | `Dateofrequest`                   | Date                        |
| `requestingRegion`                | `Region`                          | Text/choice                 |
| `requestingDepartment`            | `Department`                      | Text/choice                 |
| `productName`                     | `Product`                         | Text                        |
| `therapeuticArea`                 | `TA`                              | Text                        |
| `subTherapeuticArea`              | `SubTA`                           | Text                        |
| `startDate`                       | `Startdate`                       | Date                        |
| `endDate`                         | `Enddate`                         | Date                        |
| `archerCAW`                       | `Archer`                          | Text                        |
| `programOwner`                    | `ProgramOwner`                    | Person                      |
| `gemsManager`                     | `GEMSManager`                     | Person                      |
| `approverGemsTL`                  | `GEMSTL`                          | Person                      |
| `approverNextLevelManager`        | `ApproverNextLevelManager`        | Person                      |
| `approverEDMA`                    | `ApproverEDMA`                    | Person                      |
| `approverCommercialLegalApprover` | `ApproverCommercialLegalApprover` | Person                      |
| `status`                          | `Status`                          | Text/choice                 |
| `author`                          | `Author`                          | SharePoint system field     |
| `attachments`                     | List item attachments             | SharePoint item attachments |

Additional client-side fields `ProgrmaOwnerString` and `GEMSManagerString` are read from the SharePoint item when available.

---

## 4. Configurable Lists and Web Part Settings

The Action Memo form is configurable through the SPFx property pane. It accepts:

- Document Form Requests list
- Products list
- Therapeutic Area list
- Sub-Therapeutic Area list
- Approvers GEMS POC list
- Approvers GEMS TL list
- Confirmation Logs list
- Group ID
- Banner title/content
- Program content
- Configurable required fields

The table web part can target **multiple SharePoint lists**. This allows records coming from different lists to appear in one consolidated table.

The table additionally supports:

- Standard user filter
- Admin filter
- Admin SharePoint group ID
- Link template used to open the form
- Background/text/link colors
- Page size
- Search visibility

---

## 5. Form Modes

The same form operates in both create and edit/view mode.

### Create mode

If no `itemID` query-string parameter is present:

- No current SharePoint record is loaded.
- The user can enter form data.
- `dateOfRequest` defaults to the current date.
- The form may receive a `doctype` query-string parameter and preselect the document type.

### Existing record mode

When `itemID` exists:

- The item is loaded from SharePoint.
- Attachments are loaded.
- Related approval logs are loaded.
- The current approval batch is determined.
- User permissions and editability are calculated.

The form can also receive a `listID` query parameter. When present, `ActionMemoService` accesses the source list by GUID rather than by configured title. This supports the Doc Type 2 table opening records that may originate from more than one list.

---

## 6. Form Fields

The form model contains:

### Program details

- Document Type
- Date of Request
- Requesting Region
- Requesting Department / Function
- Product Name
- Therapeutic Area
- Sub-Therapeutic Area
- Activity Name
- Start Date
- End Date
- Veeva Event ID / Archer CAW

### People and workflow fields

- Program Owner
- GEMS Manager
- GEMS TL Approver
- Next Level Manager Approver
- EDMA Approver
- Commercial Legal Approver

### Files

- Attachments

### System fields

- ID
- Status
- Author

---

## 7. Dropdown and Reference Data Logic

### Document Type

Static supported values:

- Executive Summary
- CSA

### Requesting Region

Static supported values:

- US
- Global
- EMEAC
- AP
- LA

### Requesting Department / Function

Static supported values:

- Communications
- CORE
- EDSA
- GMSA - TA
- GMSA - Other
- Human Health
- Policy
- Other
- Social Business Innovation

### Product

Products are read from the configured Products list with:

- `Active eq 1`
- sorting by Title
- linked Therapeutic Area information

### Therapeutic Area

The selected Product controls the available Therapeutic Area. The implementation finds the therapeutic area associated with the selected product and limits the dropdown accordingly.

### Sub-Therapeutic Area

The Sub-Therapeutic Area list is dynamically filtered by the selected Therapeutic Area:

`Therapeutic_x0020_Area/Title eq '<selected therapeutic area>'`

### Approvers

GEMS POC and GEMS TL approver data is loaded from configurable SharePoint lists containing an `Approver` person field.

---

## 8. Required-Field Business Rules

Required fields are partly administrator-configurable through the web part property pane and partly enforced by business rules.

### Executive Summary

If Document Type = **Executive Summary**:

#### Region = US or Global

The following are always required:

- Program Owner
- GEMS Manager
- GEMS TL

#### Other regions

The following are always required:

- Program Owner
- GEMS Manager

### Non-Executive Summary / CSA

The following are always required:

- GEMS Manager
- GEMS TL
- Next Level Manager

Any other field becomes required when its field key is selected in the web part's `requiredFields` configuration.

This means configured requirements and business-rule requirements are additive.

---

## 9. Validation Rules

Validation is executed field-by-field and again across the entire form during submission.

### Standard required validation

A field produces `Required` when:

- it is configured or calculated as required, and
- the value is empty.

### Date validation

`End Date` must not be earlier than `Start Date`.

The form normalizes both dates to midnight for comparison.

Error:

`End date must be later than Start date`

### Attachment validation

If attachments are required, at least one attachment must exist.

The form also rejects zero-byte files.

Error format:

`Cannot attach empty files: <file names>`

### Save vs Submit

**Save** deliberately bypasses full-form validation.

**Submit** runs `validateAll()` and prevents submission until all validation errors are cleared.

This is an important business distinction: incomplete records can be persisted as drafts.

---

## 10. Status Workflow

Supported statuses:

- `Draft`
- `In review`
- `Rejected`
- `Approved`

### New draft

When the user chooses Save and the record has no existing status, the record becomes:

`Draft`

### Submit

When the user submits successfully, the record becomes:

`In review`

### Reject

Any authorized approver can reject an in-review request. A rejection:

1. Adds a Confirmation Log record with status `Rejected`.
2. Updates the Action Memo status to `Rejected`.
3. Stops the approval cycle.

### Resubmission

Rejected records are editable by authorized editors and can be resubmitted.

Approval cycles are separated using **batch numbers** in the Confirmation Log list.

### Approved

A record becomes `Approved` only when all applicable approvers for that business scenario have approved.

---

## 11. Approval Routing Logic

Approval routing differs by document type and region.

### Executive Summary – US or Global

Required approval participants:

- Program Owner
- GEMS TL

### Executive Summary – Other Regions

Required approval participant:

- Program Owner

### Other document types / CSA

Required approval participants:

- GEMS TL
- Next Level Manager
- EDMA
- Commercial Legal Approver

Only approvers participating in the calculated route are considered when determining whether the request can transition to Approved.

---

## 12. Approval Eligibility

An Approve/Reject action is available only when all of the following are true:

- The record exists.
- Status is `In review`.
- The current user has not already approved/rejected in the current approval batch.
- The current user matches one of the calculated approval-person fields.

The current role is mapped to a friendly audit-log value:

- Program Owner
- GEMS TL
- Next Level Manager
- EDMA
- Commercial Legal Approver

---

## 13. Approval Audit Trail

Approval decisions are stored in the configured Confirmation Logs list.

Each log includes:

- Status
- Request ID
- Batch Number
- Role
- Author
- Created date

### Batch logic

Batch 1 is used initially.

If a rejection exists for a request, the next approval cycle uses:

`previous rejected batch + 1`

This isolates approvals for a resubmitted request from approvals in a previous rejected cycle.

When a rejected record is displayed, the UI intentionally loads the previous batch for history display.

---

## 14. Permission and Edit Rules

### Form visibility

For an existing Action Memo, access is allowed when the current user is any of:

- Author
- Program Owner
- GEMS Manager
- GEMS TL
- Next Level Manager
- EDMA
- Commercial Legal Approver
- Member of the configured SharePoint group

Otherwise the user sees the configured insufficient-permission message.

### Editability

Fields are editable when:

- The record is new, or
- status is blank, Draft, or Rejected,
- and the current user is the Author or GEMS Manager.

In-review and approved records are effectively read-only to editors.

---

## 15. Important Permission Implementation Concern

The Action Memo form's group-membership check appears to contain a defect.

It retrieves all members of the configured group, but the code sets `userIsInGroup = true` whenever the group contains **any member**, rather than checking whether the current user is one of those members.

Conceptually, the current logic behaves as:

`groupMembers.length > 0 => current user treated as group member`

This may allow unauthorized users to satisfy the group-based access condition whenever the configured group is non-empty.

This should be reviewed and corrected by comparing the current user's ID against the returned group-member IDs.

---

## 16. Attachment Behavior

Attachments are SharePoint list item attachments.

### Adding files

Files selected locally are downloaded into an ArrayBuffer and uploaded after the list item is created/updated.

### Replacing duplicate file names

If a newly selected file has the same name as an existing attachment:

1. The user receives a replacement confirmation dialog.
2. On confirmation, the old file is removed from form state.
3. The replacement file is added.

### Removing files

When editing an existing record, the component compares original attachments against the current form state and deletes removed files from SharePoint.

### Failure handling

Each upload/delete operation is checked individually. Any failed operation causes the overall attachment operation to throw an error.

---

## 17. Concurrency / Duplicate Submission Protection

The Action Memo form has explicit submit-in-flight protection:

- `isSubmitInFlightRef`
- `isSubmitting`

A second submit attempt while a save/submit is already running is ignored.

This is specifically useful for preventing accidental double creation caused by double-clicking the submit button.

---

## 18. Table Web Part

The Doc Type 2 table is effectively the dashboard/listing component for the Action Memo data.

### Display columns

- ID
- Status
- Activity Name
- Document Type
- Start Date
- Therapeutic Area
- Sub-Therapeutic Area
- Program Owner
- Delete action when permitted

Activity Name is a hyperlink into the configured form page.

The generated URL includes:

- item ID
- source list ID

This is what allows the form to reopen the correct record even when the dashboard combines multiple lists.

---

## 19. Table Search and Filtering

The table supports server-side SharePoint filtering by:

- ID
- Activity Name
- Document Type
- Region
- Department / Function
- Program Owner
- Start Date – From
- Start Date – To
- Therapeutic Area
- Sub-Therapeutic Area

Text search for Activity Name uses SharePoint `substringof()`.

The To-date filter is implemented as `< next day`, making the selected date inclusive.

---

## 20. Admin vs Standard Table Filtering

The web part accepts two configurable OData fragments:

- `filter`
- `filter_admin`

Both can contain the token:

`{{userid}}`

At runtime it is replaced with the current SharePoint user ID.

### Admin determination

The current user is an admin if their SharePoint user ID exists in the configured admin group.

### Behavior

For admins:

- `filter_admin` is used.

For non-admins:

- On the list titled exactly `Document Form Requests`, `filter` is used.
- For other configured lists, `filter_admin` is used.

This exact-title check is a maintenance concern because changing the SharePoint list title would alter the filter behavior.

---

## 21. Table Deletion Rule

A table row exposes Delete only when:

- Status is not `Approved`, and
- the current user's display name equals the item's GEMS Manager display name.

Deletion is performed directly against the source list/item.

### Design concern

This rule compares user **display names**, not SharePoint IDs. User IDs would be safer because display names are not guaranteed to be unique or immutable.

---

## 22. Pagination and Ordering

- Up to 5,000 records are requested per source list.
- Multiple source-list responses are flattened.
- Results are sorted by Start Date descending.
- Client-side pagination is then applied.
- Default page size is 10 unless configured otherwise.
- Property-pane page size supports 1–100.

---

## 23. Key End-to-End Workflow

1. User opens the Action Memo form.
2. User completes details and selects workflow participants.
3. User may Save, producing a Draft.
4. User submits.
5. Validation executes.
6. Main SharePoint item and attachments are saved.
7. Status becomes `In review`.
8. Applicable approvers access the record.
9. Each approval/rejection is written to Confirmation Logs.
10. Any rejection sets the request to Rejected.
11. Author/GEMS Manager may revise and resubmit.
12. A new approval batch is used.
13. When every applicable approver has approved, status becomes Approved.
14. Dashboard/table provides searchable access to records.

---

## 24. Maintenance and Technical Risks

### Group-membership defect

The form-level group-membership logic does not appear to verify the current user's membership. This is the most significant issue identified during code review.

### Hard-coded business constants

Document type, region and department values are compiled into TypeScript rather than driven by SharePoint configuration.

### Dynamic required fields

Required fields are site/web-part configuration rather than intrinsic list-schema rules. A web part configured differently on another page could therefore enforce different submission requirements against the same list.

### Client-side security

Most permission decisions are UI/business logic. SharePoint list permissions still remain the true security boundary and should be configured independently.

### Display-name deletion comparison

Delete authorization in the dashboard uses display-name comparison and should preferably use user IDs.

### Exact list-title dependency

`Document Form Requests` is hard-coded when selecting standard-user vs admin filter behavior.

### 5,000-item retrieval

The dashboard retrieves up to 5,000 records per list and performs pagination in the browser. At larger scale, server-side paging should be considered.

---

## 25. Primary Source Files

- `src/webparts/actionMemoForm/ActionMemoFormWebPart.ts`
- `src/webparts/actionMemoForm/components/ActionMemoForm.tsx`
- `src/webparts/doctype2Table/Doctype2TableWebPart.ts`
- `src/webparts/doctype2Table/components/Doctype2Table.tsx`
- `src/services/ActionMemoService.ts`
- `src/services/ConfirmationLogService.ts`
- `src/models/actionMemo.ts`
- `src/constants/index.ts`
- `src/constants/dropdown.ts`
- `src/constants/enum.ts`
