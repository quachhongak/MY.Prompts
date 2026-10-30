# MCS.ActionMemo – Doc Type 3 Technical Documentation

## 1. Scope

This document covers the two SPFx web parts that operate together as the **Doc Type 3 solution**:

- `src/webparts/docType3Form`
- `src/webparts/doctype3Table`

The form manages Doc Type 3 document requests, attachments, workflow participants and approval. The table provides searchable access to those records.

---

## 2. Architecture

### Technology stack

- SharePoint Framework
- React
- TypeScript
- Fluent UI
- PnPjs / `@pnp/sp`
- PnP SPFx Controls / Property Controls
- SharePoint lists
- SharePoint list attachments

### Main components

| Component                   | Responsibility                                      |
| --------------------------- | --------------------------------------------------- |
| `DocType3FormWebPart.ts`    | SPFx configuration/bootstrap                        |
| `DocType3Form.tsx`          | Form, validation, permissions and approval workflow |
| `DocType3Service.ts`        | CRUD, choices and attachments                       |
| `ConfirmationLogService.ts` | Shared approval audit/batch service                 |
| `Doctype3TableWebPart.ts`   | Dashboard web part configuration                    |
| `Doctype3Table.tsx`         | Search, listing, delete, navigation and pagination  |
| `docType3.ts`               | Data model                                          |

---

## 3. Data Schema

| Application field  | SharePoint field   | Type / behavior             |
| ------------------ | ------------------ | --------------------------- |
| `expertName`       | `Title`            | Text / document name        |
| `documentType`     | `DocumentType`     | SharePoint Choice           |
| `dateOfRequest`    | `DateOfRequest`    | Date                        |
| `requester`        | `Requester`        | Person                      |
| `approverGemsTL`   | `ApproverGEMSTL`   | Person                      |
| `approverBusiness` | `ApproverBusiness` | Person                      |
| `status`           | `Status`           | Text/choice                 |
| `attachments`      | List attachments   | SharePoint item attachments |
| `author`           | `Author`           | SharePoint system field     |

---

## 4. Web Part Configuration

The Doc Type 3 form property pane allows configuration of:

- Banner title
- Banner content
- Group ID
- Main Doc Type 3 list
- Approvers GEMS TL list
- Confirmation Logs list
- Required fields

The table web part allows configuration of:

- Header
- Description
- Source list
- Standard filter
- Admin filter
- Admin group ID
- Form link
- Colors
- Page size
- Search visibility

---

## 5. Form Initialization

### New request

Initial values include:

- empty Expert Name
- no Document Type
- no Requester
- no approvers
- current date as Date of Request
- empty attachments

A `doctype` query-string value can pre-populate the Document Type.

### Existing request

An `itemID` query-string parameter causes the form to:

1. Fetch the SharePoint item.
2. Load attachments.
3. Calculate the current approval batch.
4. Load approval history.
5. Evaluate permissions.
6. Populate form state.

---

## 6. Document Type Configuration

Unlike Action Memo, Doc Type 3 does not hard-code all document type values.

The form reads the `Choices` collection from the SharePoint `DocumentType` field.

The table also reads the same field's choices dynamically.

This makes the available document types centrally configurable through the SharePoint list schema.

---

## 7. Form Fields

- Expert Name / Document Name
- Document Type
- Date of Request
- Requester
- GEMS TL Approver
- Business Approver
- Attachments
- Status
- Author

---

## 8. Required Field Rules

Required fields are configured in the web part property pane.

Supported configurable fields are:

- Expert Name
- Document Type
- Date of Request
- GEMS TL Approver
- Business Approver
- Requester
- Attachment Files

### Conditional rule

When Document Type is:

`Expert Classification`

the **GEMS TL Approver is explicitly not required**, even when that field is selected in the web part's required-field configuration.

This is the principal conditional validation rule in Doc Type 3.

---

## 9. Validation

### Required fields

Required fields return:

`Required`

when empty.

### Attachments

When configured as required, at least one file must be attached.

Zero-byte files are rejected with:

`Cannot attach empty files: <file names>`

### Save vs Submit

As with Action Memo:

- Save skips full validation.
- Submit performs full validation.

This permits incomplete Draft records.

---

## 10. Status Workflow

Statuses:

- Draft
- In review
- Rejected
- Approved

### Save

An unsaved-status record saved without submission receives:

`Draft`

### Submit

A successfully submitted request receives:

`In review`

### Reject

An eligible approver can reject the request. This:

- creates a rejection Confirmation Log
- sets the request to `Rejected`

### Approve

When all populated required approval participants have approved, the request becomes:

`Approved`

---

## 11. Approval Participants

The approval model contains:

- Business Approver
- GEMS TL Approver

### Approval eligibility

Approve/Reject is available only when:

- user has not already responded in the current batch
- record exists
- status is `In review`
- current user is either Business Approver or GEMS TL Approver

### Expert Classification

Because the GEMS TL field can be omitted for Expert Classification, an Expert Classification request can effectively complete approval based on the remaining populated approver(s), most notably the Business Approver.

The final approval calculation only checks an approver when the corresponding field contains a person.

---

## 12. Approval Completion Logic

After an approval log is written:

1. The code evaluates the GEMS TL approver if present.
2. It evaluates the Business approver if present.
3. For each present approver, it finds that person's approval log.
4. Every populated approver must have an Approved log.
5. If so, status becomes Approved.

Approvers can act in any order.

---

## 13. Approval Audit and Batches

Doc Type 3 uses the same Confirmation Log service as Action Memo.

Each decision stores:

- Status
- Request ID
- Batch Number
- Role
- Author
- Created

Roles are recorded as:

- Business
- GEMS TL

After rejection, the next cycle increments the batch number.

This prevents prior-cycle approvals from satisfying approval requirements after a rejected request has been changed and resubmitted.

---

## 14. Form Permissions

### Approved items

If the request is Approved:

**everyone who can reach the SharePoint page is allowed by the component to view it.**

### Non-approved items

Access is allowed to:

- Author
- Requester
- GEMS TL Approver
- Business Approver
- member of the configured SharePoint group

Otherwise the insufficient-permission message is shown.

### Editability

Fields can be edited when:

- request is new, or
- status is blank/Draft/Rejected,
- and the user is Author or Requester.

In-review records are read-only except for workflow actions.

---

## 15. Important Permission Implementation Concern

The configured-group check in Doc Type 3 has the same apparent defect as Action Memo.

The implementation loads the configured group's members, but sets `userIsInGroup` to true whenever the returned group contains any member.

It does not compare the current user's ID to the member list.

Therefore, if the configured group is non-empty, the component may treat every current user as belonging to it.

This should be corrected by testing current user ID membership explicitly.

---

## 16. Attachment Workflow

The attachment lifecycle mirrors Action Memo.

### Add

New local files are converted to ArrayBuffers and uploaded to the SharePoint item.

### Duplicate name

Duplicate file names invoke a confirmation dialog before replacement.

### Remove

Existing attachments removed from form state are deleted from SharePoint during save/submit.

### Validation

Empty files are prevented from submission.

---

## 17. Table Web Part

The Doc Type 3 table shows:

- ID
- Status
- Document Name
- Date of Request
- Document Type
- Requester
- Delete control

Document Name links to:

`<configured link><item ID>`

and opens in a new browser tab.

---

## 18. Search and Filters

Server-side SharePoint filtering is supported for:

- ID
- Expert / Document Name
- Document Type
- Requester
- Date of Request From
- Date of Request To

Name filtering uses:

`substringof('<value>',Title)`

Requester filtering uses the SharePoint person ID.

The To date is inclusive through the same `< next day` technique used by the Action Memo dashboard.

---

## 19. Standard vs Admin Filtering

The table accepts configurable OData fragments:

- `filter`
- `filter_admin`

`{{userid}}` placeholders are replaced by the current SharePoint user ID.

If the current user belongs to the configured admin group:

- admin filter is used.

Otherwise:

- standard filter is used.

Unlike the form-level group check, the table's admin-group logic correctly compares current user ID against the list of group members.

---

## 20. Delete Rule

Delete is displayed when:

- Status is not `Approved`
- Requester's displayed name equals the current user's displayed name

The item is then deleted directly from the configured Doc Type 3 SharePoint list.

### Design concern

This compares display names rather than stable SharePoint user IDs. A user-ID comparison would be more reliable.

---

## 21. Pagination

The dashboard:

- retrieves up to 5,000 matching items
- stores matching results client-side
- paginates locally
- defaults to 10 records per page
- supports configurable page size up to 100

For very large lists, true server-side pagination would scale better.

---

## 22. End-to-End Workflow

1. User opens Doc Type 3 form.
2. User provides document information, requester and approvers.
3. User optionally saves an incomplete Draft.
4. User submits.
5. Required-field/attachment validation runs.
6. Main SharePoint record is created/updated.
7. Attachments are synchronized.
8. Status becomes `In review`.
9. Business and/or GEMS TL approvers review.
10. Each action creates an audit log.
11. A rejection sets request to Rejected.
12. Author/Requester can revise and resubmit.
13. Resubmission starts a new approval batch.
14. When every populated approver has approved, status becomes Approved.
15. Approved requests become viewable by all page users according to the component-level access logic.
16. Dashboard provides search and navigation.

---

## 23. Technical Risks and Maintenance Notes

### Group access bug

The form's configured-group test should be fixed; currently a non-empty group may effectively authorize unrelated users.

### UI logic is not the security boundary

Permissions described here are client-side behavior. SharePoint list/item permissions remain necessary for actual data security.

### Dynamic document type is a strength

Doc Type 3 reads DocumentType choices from the list, reducing code changes when document types change.

### Required fields remain page configuration

The list itself does not necessarily enforce all these requirements; the SPFx instance configuration controls which fields are required.

### Display-name delete authorization

Requester deletion rights should preferably compare SharePoint user IDs.

### 5,000-item limit

The current table architecture is reasonable for moderate data volumes but should move toward server-side pagination/filtering for high-volume usage.

---

## 24. Primary Source Files

- `src/webparts/docType3Form/DocType3FormWebPart.ts`
- `src/webparts/docType3Form/components/DocType3Form.tsx`
- `src/webparts/doctype3Table/Doctype3TableWebPart.ts`
- `src/webparts/doctype3Table/components/Doctype3Table.tsx`
- `src/services/DocType3Service.ts`
- `src/services/ConfirmationLogService.ts`
- `src/models/docType3.ts`
- `src/constants/index.ts`
- `src/constants/enum.ts`
