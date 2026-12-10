# Restate-AI n8n workflow hardening report

## Scope
Static review of all 14 n8n exports. Changes are isolated to `production/finalize-n8n-workflows`. The `main` branch is unchanged.

## Changes applied
- Main Orchestration: explicitly maps request context and structured data into Buyer, Sales, CRM and Google Workspace sub-workflows instead of invoking them with empty inputs.
- Buyer Agent: connected the workflow trigger to request normalization and memory retrieval; connected both live execution and evaluation paths to the memory load; removed an unused Data Table-create node from the execution path; fixed memory normalization to read the actual inbound request/evaluation item rather than treating the memory-table row as the incoming request. In this pass, connected parsed buyer requirements through `Prepare Property Search Request` into the property-search sub-workflow call, preserved the buyer role, and mapped available filters (budget, possession, parking, furnishing, carpet area, amenities and purpose). The search tool trigger declares the additional filter inputs. A follow-up integration trace found that the matching engine still required nested `search_requirements` even though the caller passed flat fields; both the validator and matching engine now accept nested or normalized top-level requirements while excluding property records from being mistaken for buyer requirements.
- Google Workspace: restricted Drive upload validation to the payload actually supported by the binary-preparation code (non-empty UTF-8 text in `data.content`); corrected Calendar create attendees mapping to an array expression.
- Earlier hardening retained: missing Knowledge + Notion integration now returns an explicit `not_configured` response rather than attempting to call a fake workflow ID; Calendar update maps summary, description, start, end and attendees; Drive upload is explicitly configured for binary property `data`.

- Reconciled all 12 actual Execute Workflow calls across the 14 supplied exports to the exported child workflow IDs. Corrected stale IDs in Main Orchestration, Buyer Agent, Sales Agent and Property Management Master. For seven calls to child workflows configured to accept all input data, removed empty/partial `workflowInputs` mappers so the full input item is passed through. The branch now has zero unresolved Execute Workflow references against the supplied export set.

## Remaining production blockers
1. No n8n instance was connected for import, activation, execution, or node-version compatibility checks.
2. Credential references are incomplete in the supplied exports: only 4 of 25 Airtable nodes contain credential references, and none of the 10 Gmail/Google Calendar/Google Drive nodes contain credential references. All 4 OpenRouter Chat Model nodes do contain credential references. Verify and assign least-privilege credentials in the target n8n instance; the export cannot prove those live credentials work.
3. Knowledge + Notion sub-workflow is not present in the 14 exports and remains intentionally disabled/not configured.
4. Property matching, CRM activity schemas, property ownership enforcement, user-management access control and Google Drive folder resolution need live tests against the actual Airtable/Google data.
5. This is currently a no-auth test project by user direction. Treat webhook `user_id` and `user_role` as test labels only, never as verified identity. Keep the public webhook behind Cloudflare Access/IP allowlisting or otherwise restrict test access; do not use real customer data or activate it as a public production endpoint.
6. OpenRouter model identifiers, rate limits, fallback behavior, structured-output support and token budgets require live verification.
7. All workflows remain inactive; no external side effects were executed.

## Validation
- All 14 source files were parsed as JSON during review.
- Added automated static validation in `.github/workflows/validate-n8n-workflows.yml` and `scripts/validate-n8n-workflows.mjs`.
- Initial connection references were checked for dangling node names.
- Buyer Agent and Buyer Property Search exports were re-fetched after updates and parsed successfully; the new Buyer Agent search path resolves to existing node names. The Buyer Property Search validator and matching-engine input contracts were aligned in commit `ebb8e9b5963dc1b0eebbfc017bd9b88e842918ab`.
- Removed the Buyer Agent export's pre-existing orphaned `buyer_conversation_memory1` connection metadata.
- The first graph audit found stale Execute Workflow IDs. After receiving the supplied project archive, references were reconciled by exact exported workflow names/IDs and updated on the feature branch. A fresh branch audit found 12 actual Execute Workflow calls and 0 unresolved targets among the 14 exports. Seven calls to `passthrough` child triggers now omit `workflowInputs`, matching n8n's documented requirement for sub-workflows configured to accept all data.
- Added a Node.js static validator and GitHub Actions workflow to check JSON syntax, required workflow/node IDs, duplicate workflow/node names or IDs, and dangling connection targets. The validator warns (rather than guesses) when Execute Workflow IDs are not represented in the export set.
- Extended the validator to flag likely hard-coded API credentials/private keys and warn when exported webhook nodes have no workflow-level authentication. These checks are guardrails, not a substitute for secret scanning of deployment systems or Cloudflare Access.
- The first validator pass found one Buyer Agent node without an ID; assigned a stable UUID. After the ID and pass-through fixes, GitHub Actions run 18 completed successfully: https://github.com/ritik-exelance-it/Restate-AI/actions/runs/48542221576. The validator confirms structural checks pass; the separate branch audit confirms 12 actual sub-workflow calls resolve to exported workflow IDs.
- Updated JSON exports are reserialized before commit.
- Branch-level JSON parse and connection-reference checks were run after commit.

## Deployment acceptance checklist
- Import all 14 workflows into a staging n8n workspace and resolve any version/credential warnings.
- For this test phase, restrict webhook access at the Cloudflare/network layer and use synthetic test identities/data. Before production, add trusted authentication and derive identity/role from verified claims.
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
