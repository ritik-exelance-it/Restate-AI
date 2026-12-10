# Restate-AI n8n workflow hardening report

## Scope
Static review of all 14 n8n exports. Changes are isolated to `production/finalize-n8n-workflows`. The `main` branch is unchanged.

## Changes applied
- Main Orchestration: explicitly maps request context and structured data into Buyer, Sales, CRM and Google Workspace sub-workflows instead of invoking them with empty inputs.
- Buyer Agent: connected the workflow trigger to request normalization and memory retrieval; connected both live execution and evaluation paths to the memory load; removed an unused Data Table-create node from the execution path; fixed memory normalization to read the actual inbound request/evaluation item rather than treating the memory-table row as the incoming request. The pre-existing property-search preparation/call nodes remain unconnected and are not an active capability; they must be integrated and tested before claiming buyer property search is supported.
- Google Workspace: restricted Drive upload validation to the payload actually supported by the binary-preparation code (non-empty UTF-8 text in `data.content`); corrected Calendar create attendees mapping to an array expression.
- Earlier hardening retained: missing Knowledge + Notion integration now returns an explicit `not_configured` response rather than attempting to call a fake workflow ID; Calendar update maps summary, description, start, end and attendees; Drive upload is explicitly configured for binary property `data`.

## Remaining production blockers
1. No n8n instance was connected for import, activation, execution, or node-version compatibility checks.
2. Credentials and access scopes for OpenRouter, Airtable, Google Calendar, Gmail and Drive cannot be verified from exports.
3. Knowledge + Notion sub-workflow is not present in the 14 exports and remains intentionally disabled/not configured.
4. Property matching, CRM activity schemas, property ownership enforcement, user-management access control and Google Drive folder resolution need live tests against the actual Airtable/Google data.
5. The Main Orchestration webhook export has no authentication configured. Do not expose/activate it publicly until an authentication method and trusted identity mapping are configured. User-supplied `user_id` and `user_role` are not proof of identity.
6. OpenRouter model identifiers, rate limits, fallback behavior, structured-output support and token budgets require live verification.
7. All workflows remain inactive; no external side effects were executed.

## Validation
- All 14 source files were parsed as JSON during review.
- Initial connection references were checked for dangling node names.
- Updated JSON exports are reserialized before commit.
- Branch-level JSON parse and connection-reference checks were run after commit.

## Deployment acceptance checklist
- Import all 14 workflows into a staging n8n workspace and resolve any version/credential warnings.
- Configure webhook authentication and derive identity/role from a trusted identity provider, not caller-supplied fields.
- Map each required credential and test Airtable base/table/field IDs and permissions.
- Add the Knowledge + Notion workflow or disable that capability in product routing.
- Test buyer memory retrieval/upsert with new and existing conversations.
- Test property CRUD and verify ownership checks cannot be bypassed by changing request fields.
- Test CRM activity create/update against live single-select/date schemas.
- Test Gmail send/search, Calendar create/update/cancel/get, and Drive upload/download with non-sensitive test data.
- Test provider timeouts, invalid model responses, rate limits, duplicate requests and partial failures.
- Activate only after staging acceptance and monitored rollout.

## Certification status
**Not production-certified.** Static hardening is not equivalent to live integration testing. No workflow was activated and no live external API call was made.
