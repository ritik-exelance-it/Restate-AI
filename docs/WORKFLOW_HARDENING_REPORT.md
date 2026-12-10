# Restate-AI n8n workflow hardening report

## Scope
Reviewed the 14 n8n workflow JSON exports in this repository. Changes are isolated to branch `production/finalize-n8n-workflows`; `main` remains unchanged.

## Applied changes
1. **Main Orchestration — Knowledge + Notion route:** removed the literal `REPLACE_WITH_WORKFLOW_ID` sub-workflow reference. The route now returns a structured `not_configured` result while preserving request context. Import the missing Knowledge + Notion workflow and configure its workflow ID before enabling this capability.
2. **Google Workspace — Update Calendar Event:** mapped description, start, end and attendees in addition to summary, so the fields accepted by request validation are forwarded to the calendar update node.
3. **Google Workspace — Upload Drive File:** explicitly configured the Google Drive node for file upload and mapped the incoming binary property `data` created by the preceding binary-preparation node.

## Findings requiring environment configuration or further testing
- Credential references for Airtable, OpenRouter, Google Calendar, Gmail and Google Drive must be mapped and verified in the target n8n instance.
- Airtable base/table IDs and column schemas require validation against the live base.
- The Knowledge + Notion sub-workflow is absent from the supplied 14 exports; that route intentionally reports `not_configured`.
- AI model/provider availability, rate limits, prompt behavior and response schemas require live integration tests.
- Webhook authentication, production URLs and deployment-specific environment variables must be configured in n8n.
- Authorization and data-access scoping require end-to-end tests using representative roles.
- Google Drive folder lookup and upload/download permissions require live testing. Confirm folder search is constrained to folders in the target Drive.
- All 14 exports were inactive in the source snapshot and remain inactive.

## Validation performed
- Parsed all 14 source exports as JSON.
- Checked node-name references in workflow connections; no dangling connection targets were found in the initial snapshot.
- Reviewed node types, credential references, placeholder strings, routing, and selected Code-node logic.
- Re-serialized both modified workflow exports as JSON before commit.

## Not performed
No workflows were imported into an n8n instance, credentials were not exercised, no external Airtable/Google/OpenRouter API calls were made, and no end-to-end executions were run. This is a reviewed and hardened candidate branch, not production execution certification.

## Staging checklist
1. Import the 14 JSON exports into a staging n8n workspace.
2. Map credentials and verify Airtable bases, tables and fields.
3. Add the missing Knowledge + Notion workflow and configure its workflow ID.
4. Test success, validation-error, not-found, unauthorized and provider-failure cases for each sub-workflow.
5. Verify Google Calendar partial updates and Google Drive upload with a non-sensitive test file.
6. Configure webhook authentication and rate limiting.
7. Activate only after staging acceptance.
