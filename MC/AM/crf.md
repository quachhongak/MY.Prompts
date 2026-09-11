# MCS.CompensationForm – Full Technical Documentation

## 1. Scope

This document covers the complete SPFx solution in `quachhongak/MCS.CompensationForm`.

The solution contains two web parts that belong to the same business process:

1. `compensationForm`
2. `compensationRequestsView`

The form manages the full lifecycle of an individual consultant compensation request. The view web part provides the searchable dashboard used to find and open requests.

## 2. Business Purpose

The solution manages requests to compensate consultants for services already performed. It captures consultant identity, service dates, budget information, delivery method, Transfer of Value (ToV) reporting information, payment information, supporting documents, and an internal GEMS/MEDED audit section.

At a high level:

1. Requester creates a compensation request.
2. Requester may save an incomplete request as Draft.
3. A completed request is submitted as In Review.
4. MEDED/GEMS reviews the request and completes payment/audit information.
5. Reviewer may approve or reject.
6. A rejected request returns to the requester for corrections.
7. An approved request normally becomes Approved.
8. If required ToV data is not yet available, approval moves the request to `Pending ToV data`.
9. The requester can later provide the ToV data.

## 3. Technology Architecture

- SharePoint Framework (SPFx)
- React
- TypeScript
- Fluent UI
- Formik
- Yup
- PnPjs / `@pnp/sp`
- PnP SPFx Controls / Property Controls
- SharePoint lists
- SharePoint Person and Choice fields
- SharePoint list item attachments

The repository README identifies the project as SPFx 1.21.1.

## 4. Main Components

| Component                                  | Responsibility                                                       |
| ------------------------------------------ | -------------------------------------------------------------------- |
| `CompensationFormWebPart.ts`               | SPFx property-pane configuration and form bootstrap                  |
| `CompensationForm.tsx`                     | Data loading, access rules, save/submit/approve/reject orchestration |
| `subcomponents/CompensationForm/index.tsx` | Form UI, role-based editability, calculations, attachment UI         |
| `validation.ts`                            | Formik/Yup validation and conditional rules                          |
| `CompensationService`                      | Main SharePoint CRUD, choices, attachments, request queries          |
| `CompensationRequestResultService`         | Approval/rejection audit-log access                                  |
| `PermissionService`                        | SharePoint list permission and group-membership checks               |
| `CompensationRequestsView`                 | Dashboard load/search behavior                                       |
| `CompensationRequestsTable`                | Tabular display, sort, pagination and navigation                     |

## 5. Required SharePoint Lists

The solution is configured against three primary lists:

### Compensation Requests

Stores all request data and attachments.

### Countries

Stores country names and the `reportable` flag that drives ToV rules.

### Compensation Request Logs

Stores approval/rejection history:

- Request ID
- Status
- Comments
- Date
- Approver

## 6. Compensation Request Schema

| Application field                     | SharePoint field                   | Purpose                               |
| ------------------------------------- | ---------------------------------- | ------------------------------------- |
| `submitter`                           | `Submitter`                        | Person selected as Submitted By       |
| `payeeName`                           | `Title`                            | Consultant/payee                      |
| `payeeCountry`                        | `PayeeCountry`                     | Country lookup                        |
| `nwa`                                 | `NWA`                              | NWA reference                         |
| `costCenter`                          | `CostCenter`                       | Cost center                           |
| `dateServiceStart`                    | `DateServiceStart`                 | Service start                         |
| `dateServiceEnd`                      | `DateServiceEnd`                   | Service end                           |
| `deliveryTypes`                       | `DeliveryTypes`                    | Multi-choice delivery method          |
| `venueName`                           | `VenueName`                        | Face-to-face venue                    |
| `venueCityState`                      | `VenueCityState`                   | Face-to-face city/state               |
| `venueCountry`                        | `VenueCountry`                     | Face-to-face country                  |
| `otherExplanation`                    | `OtherExplanation`                 | Explanation for Other delivery        |
| `otherVenue`                          | `OtherVenue`                       | Venue for Other delivery              |
| `otherCityState`                      | `OtherCityState`                   | City/state for Other delivery         |
| `otherCountry`                        | `OtherCountry`                     | Country for Other delivery            |
| `tovExpenses`                         | `ToVExpenses`                      | ToV expense indicator                 |
| `tovNameUS`                           | `ToVNameUS`                        | US/Puerto Rico ToV name               |
| `tovData`                             | `ToVData`                          | ToV attached/pending selection        |
| `tovNotes`                            | `ToVNotes`                         | ToV notes                             |
| `paymentInformationName`              | `PaymentInformationName`           | Service completion certification/name |
| `paymentInformationAdditionalPayment` | `PaymentInformationAdditionalPaym` | Additional-payment choice             |
| `contractServices`                    | `ContractServices`                 | Contract service types                |
| `deliveredHours`                      | `DeliveredHours`                   | Delivered hours                       |
| `hoursTravel`                         | `HoursTravel`                      | Travel hours                          |
| `reviewCAW`                           | `ReviewCAW`                        | Internal CAW                          |
| `reviewPayeeName`                     | `ReviewPayeeName`                  | Internal payee verification           |
| `reviewFlatFee`                       | `ReviewFlatFee`                    | Flat fee                              |
| `reviewNumberOfPaid`                  | `ReviewNumberOfPaid`               | Paid hours                            |
| `reviewHourlyRateContract`            | `ReviewHourlyRateContract`         | Contract hourly rate                  |
| `reviewHourlyRatePayment`             | `ReviewHourlyRatePayment`          | Calculated hourly payment             |
| `reviewInCidental`                    | `ReviewInCidental`                 | Incidental toggle                     |
| `reviewTotal`                         | `ReviewTotal`                      | Calculated total                      |
| `reviewCurrency`                      | `ReviewCurrency`                   | Currency                              |
| `status`                              | `Status`                           | Workflow status                       |
| `attachments`                         | Item attachments                   | Supporting files                      |
| `createdBy`                           | `Author`                           | SharePoint author                     |
| `created`                             | `Created`                          | Created date                          |

## 7. Workflow Statuses

The code defines:

- `Draft`
- `In Review`
- `Approved`
- `Rejected`
- `Pending ToV data`

The last status creates a separate state where review is complete but ToV data is still outstanding.

## 8. Roles

### Requester

Primarily determined by whether current user ID equals the SharePoint item's `Author` / `createdBy`.

Can:

- create
- save Draft
- edit Draft
- edit Rejected
- submit/resubmit
- update ToV while Pending ToV data
- view own request

### MEDED Team

Configured via a SharePoint group.

Intended to:

- review In Review requests
- complete audit/payment fields
- approve
- reject with comments

### Admin

Configured via a SharePoint group.

Can override normal edit restrictions and access fields across requester, ToV and review sections.

## 9. Form Access Rules

Before rendering, the application verifies the current user has effective `EditListItems` permission on the Compensation Requests list.

Existing requests require the user to be one of:

- Requester
- MEDED team
- Admin

A MEDED user who is not requester/admin cannot view a request while it is still Draft.

## 10. Important Permission Defect

`PermissionService.checkBelongsToGroup()` correctly checks actual membership for site collection administrators.

For normal users, however, it retrieves `group.users()` and returns `true` whenever the returned value exists. Since arrays are truthy even when empty, it does not explicitly compare the current user's ID to group member IDs.

This can incorrectly classify a non-site-admin user as belonging to the configured Admin or MEDED group.

Recommended correction:

```ts
const users = await this._sp.web.siteGroups.getByName(groupName).users();
return users.some((u) => u.Id === user.id);
```

This should be treated as a priority security/business-rule fix.

## 11. Debug Mode

When Debug Mode is enabled, query-string values can override role state:

- `isrequester`
- `isadmin`
- `ismededteam`

Example:

`?isadmin=true`

This is useful for testing but should remain disabled in production.

## 12. Form Sections

### Submitted Information

- Submitted By

Defaults to current user on a new request.

### Consultant Information

- Payee Name
- Payee Country

Country drives ToV behavior.

### Budget

- NWA #
- Cost Center #

The UI displays `OR` between them.

### Consulting Information

- Start Date
- End Date
- Delivery Type
- conditional venue/location data

### Transfer of Value

Conditional compliance section based on reportable country and delivery behavior.

### Payment Information

- completion certification/name
- additional payment
- contract services
- delivered hours
- travel hours
- attachments

### GEMS / MEDED Audit & Payment

- CAW
- Payee Name verification
- Flat Fee
- Number of Paid Hours
- Hourly Rate per Contract
- Hourly Rate Payment
- Incidental
- Total
- Currency

## 13. Editability Rules

### Requester fields

Editable if:

- requester AND status is Draft, Rejected or new
- OR Admin

### ToV fields

Editable if:

- requester AND status = `Pending ToV data`
- OR Admin

### MEDED review fields

Editable if:

- MEDED AND status = `In Review`
- OR Admin

### MEDED section visibility

For MEDED:

- In Review
- Rejected
- Pending ToV data
- Approved

For Admin:

- In Review
- Approved

## 14. Submit Button Visibility

Requester can submit when status is:

- New
- Draft
- Rejected
- Pending ToV data

This supports resubmission after rejection and ToV completion.

## 15. Validation Framework

Validation is implemented with Formik and Yup.

Strict validation runs before:

- Submit
- Update
- Approve
- Reject

Save as Draft allows incomplete data.

## 16. Validation Rules

### Always required

- Payee Name
- Payee Country
- Service Start
- Service End
- at least one Delivery Type
- Payment Information Name
- Payment Information Additional Payment
- at least one Contract Service

### Service dates

- Start cannot be future
- End cannot be future
- Start must be <= End
- End must be >= Start

### Face-to-face

If Delivery Type contains `Face to face`, require:

- Venue Name
- City/State
- Country

### Other

If Delivery Type contains `Other`, require:

- Explanation
- Venue
- City/State
- Country

### Hourly

If Contract Services contains `Hourly`, require:

- Delivered Hours
- Travel Hours

Both must be non-negative.

## 17. Budget Rule Discrepancy

The README states that NWA or Cost Center should be required.

The current Yup schema makes both nullable and does **not** require at least one.

So the actual implementation currently permits both to be blank.

If the README reflects the intended business rule, the schema should enforce an XOR/at-least-one condition.

## 18. ToV Rules

The selected Payee Country includes a `reportable` flag from the Countries list.

### Reportable country

`ToV Expenses` becomes required.

### United States / Puerto Rico

Hard-coded reporting countries:

- United States
- Puerto Rico

If:

- ToV Expenses = true
- country is reportable
- country is US or Puerto Rico

then `ToV Name US` is required.

### Other reportable countries

If:

- ToV Expenses = true
- reportable
- not US/Puerto Rico

then `ToV Data` is required.

Values:

- `ToV attached`
- `ToV not attached`

### ToV attachment

If `ToV attached` is selected, a ToV file is required.

The application prefixes its SharePoint attachment filename with:

`ToV Attached - `

On reload, prefixed files are separated from general attachments and treated as the dedicated ToV file.

## 19. Virtual-Only ToV Logic Concern

The UI hides the ToV section for virtual-only delivery.

However, it determines Virtual by checking whether the only selected value equals `deliveryTypeChoices[0]`.

That means the implementation assumes the first SharePoint DeliveryTypes choice is Virtual.

Changing the SharePoint choice order could break this behavior.

Recommendation: compare explicitly to a `Virtual` constant.

## 20. Attachment Logic

General attachments are SharePoint list-item attachments.

Behavior:

- local files are loaded into ArrayBuffers
- new files are uploaded after create/update
- removed files are deleted from SharePoint
- duplicate filenames invoke a replacement confirmation dialog
- any failed file operation causes an error

The dedicated ToV attachment uses the same SharePoint attachment mechanism, distinguished by filename prefix.

## 21. Financial Calculations

### Hourly Rate Payment

`Hourly Rate Payment = Hourly Rate per Contract × Number of Paid Hours`

If either input is missing, the calculated payment becomes null.

### Total

`Total = Flat Fee + Hourly Rate Payment + Incidental`

Incidental is hard-coded to **150** when `reviewInCidental` is true.

This amount is not configuration-driven.

## 22. Numeric Validation

The following values must be >= 0:

- Delivered Hours
- Travel Hours
- Flat Fee
- Number of Paid Hours
- Hourly Rate per Contract
- Hourly Rate Payment
- Total Amount

## 23. Currency

Review Currency defaults to `USD`.

The supported currency list is hard-coded in TypeScript.

## 24. Save as Draft

Save as Draft:

1. writes status `Draft`
2. persists available data
3. synchronizes attachments
4. redirects to the same page with `?itemid=<id>`

## 25. Submit Workflow

Submit:

1. validates all required rules
2. creates or updates the request
3. syncs attachments
4. sets status to `In Review`
5. redirects back to the item

## 26. Approval Workflow

Approve:

1. validates the form
2. saves current form values
3. normally sets status to `Approved`
4. creates an approval log
5. reloads the request

### Pending ToV outcome

If:

`ToV Data = ToV not attached`

then approval sets request status to:

`Pending ToV data`

The approval action is still recorded as Approved in the log.

## 27. Rejection Workflow

Reject:

1. validates the form
2. requires rejection comments
3. saves request as `Rejected`
4. creates a rejection log
5. redirects back to the request

Rejected requests become editable by the requester again.

## 28. Audit Log Schema

Each Compensation Request Result record contains:

| Field       | Purpose           |
| ----------- | ----------------- |
| `RequestId` | Main request      |
| `Status`    | Approved/Rejected |
| `Comments`  | Reviewer comments |
| `Date`      | Action date       |
| `Approver`  | Acting user       |

Unlike the previously documented Action Memo solution, this repository does not implement batch-number approval cycles.

## 29. Comments History

Existing requests render a Comments Section that loads all log entries for the request, newest first, providing an approval/rejection audit history.

## 30. Compensation Requests View

The second web part is the dashboard.

Configurable properties:

- Compensation Requests list
- Scope
- Status filter
- No-data message
- Compensation Form URL

## 31. Dashboard Scope

### All

Uses `CompensationService.get()`.

### My Requests

Uses `CompensationService.getMyRequests()`.

Important: `getMyRequests()` filters by SharePoint `Author/UserName`, not the custom `Submitter` field.

Therefore, “Requested by me” technically means **created by me**, which can differ from Submitted By when requests are entered on behalf of someone else.

## 32. Dashboard Status Filters

Available:

- None
- Draft
- Pending (`In Review`)
- Approved
- Rejected
- Pending ToV data

Status filtering is performed server-side.

## 33. Dashboard Search

Client-side search matches:

- Payee Name
- Payee Country
- Created By

Search is case-insensitive and substring-based.

## 34. Dashboard Pagination

Page sizes:

- 5
- 10
- 20
- 50
- 100

Up to 5,000 matching SharePoint items are fetched first; paging is then performed client-side.

## 35. Dynamic Choice Configuration

The form reads SharePoint field choices for:

- `DeliveryTypes`
- `ContractServices`
- `PaymentInformationAdditionalPaym`

This allows administrators to modify choices, but the code still depends on exact values such as:

- `Face to face`
- `Other`
- `Hourly`

## 36. Requester Identity Inconsistency

The solution uses two user concepts:

- SharePoint `Author` / `createdBy`
- custom `Submitter`

Submitted By is stored in `Submitter`, but:

- requester role is based on `Author`
- My Requests is based on `Author`

This can cause inconsistent behavior for delegated submissions.

## 37. Key Technical Risks

1. **Group-membership authorization defect** for non-site-admin users.
2. **NWA/Cost Center rule not enforced** despite README statement.
3. **Virtual detection depends on SharePoint choice order**.
4. **Incidental amount 150 is hard-coded**.
5. **Requester identity differs between Author and Submitter**.
6. **Client-side paging after fetching up to 5,000 items**.
7. **Debug Mode can override role state** if left enabled.
8. **Business rules depend on exact SharePoint choice text**.

## 38. Recommended Improvements

1. Correct group membership checks to compare current user ID.
2. Enforce NWA-or-Cost-Center if still required.
3. Add an explicit `Virtual` constant instead of relying on first choice.
4. Externalize the incidental amount.
5. Decide whether ownership should use Author or Submitter and apply consistently.
6. Move dashboard toward true server-side paging at scale.
7. Disable Debug Mode in production.
8. Document and govern required SharePoint choice values.
9. Add automated tests around ToV, role and status transitions.
10. Consider server-side enforcement for sensitive business/security rules.

## 39. End-to-End Flow

```text
New Request
   |
   +--> Save Draft --> Draft
   |                    |
   |                    +--> Edit --> Submit
   |
   +--> Validate --> Submit
                       |
                       v
                   In Review
                       |
                MEDED/GEMS Review
                  /          \
             Reject          Approve
               |                |
               v                +--> ToV attached/not required --> Approved
            Rejected            |
               |                +--> ToV not attached --> Pending ToV data
               |                                       |
               +--> Requester edits                     +--> Requester adds ToV
                       |                                |
                       +----------> Resubmit <----------+
```

## 40. Primary Source Files

### Form

- `src/webparts/compensationForm/CompensationFormWebPart.ts`
- `src/webparts/compensationForm/components/CompensationForm.tsx`
- `src/webparts/compensationForm/components/subcomponents/CompensationForm/index.tsx`
- `src/webparts/compensationForm/components/subcomponents/CompensationForm/validation.ts`
- `src/webparts/compensationForm/components/subcomponents/CommentsSection`

### Dashboard

- `src/webparts/compensationRequestsView/CompensationRequestsViewWebPart.ts`
- `src/webparts/compensationRequestsView/components/CompensationRequestsView.tsx`
- `src/components/CompensationRequestsTable/index.tsx`

### Services

- `src/services/compensationService.ts`
- `src/services/compensationRequestResult.ts`
- `src/services/countryService.ts`
- `src/services/permissionService.ts`
- `src/services/siteUserService.ts`

### Models / Utilities

- `src/models/compensationRequest.ts`
- `src/models/compensationRequestResult.ts`
- `src/models/country.ts`
- `src/models/user.ts`
- `src/models/attachment.ts`
- `src/utilities/enums.ts`
- `src/utilities/constants.ts`

## 41. Summary

`MCS.CompensationForm` is a two-web-part SPFx workflow solution handling consultant compensation from request creation through review, approval and ToV compliance.

The most important implemented business rules are conditional delivery-location requirements, country-based ToV logic, requester/MEDED/admin edit modes, automatic payment calculations, mandatory rejection comments, and the special `Pending ToV data` status.

The highest-priority technical issue identified is the non-site-admin SharePoint group membership check. The clearest business-rule mismatch is the README's NWA-or-Cost-Center requirement, which is not currently enforced by the validation schema.
