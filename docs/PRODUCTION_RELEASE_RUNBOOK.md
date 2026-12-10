# Restate-AI production release runbook

This runbook is the release gate for the exported n8n workflows. A successful static check is necessary but does not certify runtime behavior.

## Current release decision

**HOLD — not production-ready yet.** The branch contains statically hardened exports, but no staging import, credential verification, end-to-end execution, or production security review has been completed.

## Release blockers to close

1. **Verify the corrected Execute Workflow references in the target n8n instance.** The supplied 14-workflow archive was used to reconcile all 12 actual parent-to-child calls; the feature branch now has zero unresolved references within that export set. Confirm the same IDs exist in the target n8n instance after import. Seven calls to children configured to accept all input data now omit empty `workflowInputs` mappings so the full input item is passed through.
2. **Secure the public entry point.** The main orchestration webhook currently has no workflow-level authentication. Put Cloudflare Access (or equivalent identity-aware access) in front of it before enabling it. For customer-facing production, validate signed identity claims server-side and derive user ID and role from those claims; never trust caller-supplied `user_id` or `user_role`.
3. **Provision and verify least-privilege credentials in n8n.** The supplied exports contain credential references on only 4 of 25 Airtable nodes and none of the 10 Gmail/Google Calendar/Google Drive nodes; all 4 OpenRouter Chat Model nodes have references. Confirm each node is actually connected to a working credential in the target instance, create separate least-privilege credentials where missing, and test scopes against dedicated test resources. Never commit credential values or tokens to exports.
4. **Resolve incomplete integrations.** Knowledge/Notion is intentionally marked not configured. Implement and test it or disable routing to that capability.
5. **Verify data authorization.** Enforce record ownership and role permissions inside every read/write workflow using trusted identity context. Test cross-user access attempts for properties, leads, conversations and documents.
6. **Verify schemas and provider behavior.** Confirm Airtable base/table/field IDs, single-select values, Google scopes, Drive folder IDs, OpenRouter model availability, structured output, rate limits and timeouts.
7. **Add operational controls.** Configure persistent n8n encryption key, database/volume backups, execution-data retention, error notifications, rate limiting, request size limits and rollback. Redact personal data and secrets from logs.
8. **Run staged integration tests.** Use synthetic data for success/failure paths, duplicates/replays, provider timeouts, malformed model output, empty searches, partial writes and retries.

## Safe staging sequence

- Back up the n8n database and encryption key; confirm restore procedure.
- Import exports into a separate staging project/workspace. Keep workflows inactive initially.
- Confirm the corrected workflow IDs against the target instance, verify credential selectors, and confirm node types and versions against n8n 2.41.6.
- Put the webhook behind Cloudflare Access and restrict access to named testers.
- Use synthetic records and non-production Google/Airtable resources.
- Run each sub-workflow independently, then test orchestration end-to-end.
- Verify authorization boundaries and inspect execution logs for accidental secret/PII exposure.
- Record test evidence, approve the release, then activate in dependency order with monitoring and rollback ready.

## Go-live acceptance criteria

- [ ] No unresolved workflow-ID references.
- [ ] All required credentials use least privilege and are verified in staging.
- [ ] All read/write paths enforce trusted identity and record ownership.
- [ ] All advertised capabilities are implemented; unavailable features are not routed.
- [ ] Automated static validation passes.
- [ ] End-to-end tests pass with synthetic data, including negative/security cases.
- [ ] Backups, restore, alerting, retention and rollback are tested.
- [ ] Public webhook access is protected and rate-limited.
- [ ] A human owner signs off before activation.

## What this repository can and cannot certify

The validator checks JSON syntax, required export structure, duplicate workflow/node IDs and names, and graph connection targets. It warns about Execute Workflow IDs not represented in the export set. It cannot prove credentials, external API access, n8n node compatibility, business correctness, authorization or live execution success.
