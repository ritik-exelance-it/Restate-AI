# RESTATE AI — Project and Operator Guide

**Document purpose:** Explain the project, its architecture, workflow responsibilities, current verification, safe test procedure, limitations, and remaining work.
**Snapshot date:** 2026-12-11
**Readiness:** Showcase prototype; not production-ready.

## 1. Project purpose

RESTATE AI is a natural-language interface for real-estate operations. It is intended for buyers, sellers, sales agents/managers, property operations staff, and administrators who currently move between property databases, CRM records, email, calendars, files, and internal procedures.

The project aims to:

- Reduce repetitive lookup and follow-up work.
- Help buyers find properties and refine requirements over a conversation.
- Rank buyer/property matches deterministically and explain them clearly.
- Help sellers manage owned listings and allowed lifecycle transitions.
- Prioritize sales leads using structured CRM signals.
- Connect CRM and Google Workspace operations behind controlled workflows.
- Retrieve company guidance from Notion rather than relying on a model's general knowledge.

It is **not** intended to process payments, provide legal advice, predict market value, or autonomously perform consequential actions without a trustworthy identity and approval design.

## 2. Design principles

1. **AI interprets; workflows execute.** Models classify intent and produce explanations. n8n code and integration nodes perform validation, authorization checks, filtering, scoring, and data changes.
2. **Use verified data for facts.** Price, availability, ownership, property features, and CRM details should come from Airtable or another trusted source, not model memory.
3. **Validate before routing.** Each specialist should reject missing or malformed inputs before calling an external service.
4. **Separate modules.** The gateway calls focused sub-workflows for buyer, sales, property, matching, CRM, communication, and knowledge tasks.
5. **Use approval for consequential writes.** The live gateway now blocks writes pending approval, but the project has no approval queue or approval/resume path yet.

## 3. End-to-end architecture

```mermaid
flowchart TD
    UI["Lovable / client (external to this repo)"] -->|"HTTPS JSON"| GW["n8n Main Orchestration webhook"]
    GW --> N["Normalize request and validate identity fields"]
    N --> AI["OpenRouter orchestrator (Nemotron configuration)"]
    AI --> AP{"Write, destructive, high-risk, or approval requested?"}
    AP -->|"Yes"| HOLD["Return approval_required; do not execute"]
    AP -->|"No"| ROUTE{"Domain router"}
    ROUTE --> BUY["Buyer Agent"]
    BUY --> BSEARCH["Buyer Property Search"]
    BSEARCH --> AIRTABLE["Airtable Properties / Users"]
    ROUTE --> SALES["Sales Agent"]
    SALES --> LEADS["Get My Leads"]
    LEADS --> AIRTABLE
    ROUTE --> PM["Property Management Master"]
    PM --> PROP["Add / Get / Update / Status workflows"]
    PROP --> AIRTABLE
    ROUTE --> MATCH["Matching Engine"]
    MATCH --> AIRTABLE
    ROUTE --> CRM["CRM workflow"]
    CRM --> AIRTABLE
    ROUTE --> GOOGLE["Google Workspace workflow"]
    GOOGLE --> G["Gmail / Calendar / Drive"]
    ROUTE --> KNOW["Knowledge + Notion"]
    KNOW --> NOTION["Notion pages"]
    NOTION --> LLM["Grounded answer generation"]
    BUY -. "conversation state" .-> MEM["n8n Data Table"]
```

### Request lifecycle

1. A client submits a JSON request to the Main Orchestration webhook.
2. The gateway normalizes fields and checks required request/user information.
3. OpenRouter returns structured routing metadata (domain, action, intent, data, risk, approval requirement).
4. The live approval gate holds write/destructive/high-risk actions. It returns `status: approval_required`; it does not persist a pending action or resume execution.
5. Read requests route by domain to a specialist workflow.
6. Specialist workflows validate action-specific inputs and call Airtable, Google Workspace, or Notion.
7. The gateway formats a response for the caller.

### Request example (sandbox only)

The following illustrates the intended shape, not an instruction to call the current unauthenticated webhook:

```json
{
  "request_id": "demo-request-001",
  "conversation_id": "demo-conversation-001",
  "user_id": "sandbox-buyer-001",
  "user_role": "buyer",
  "message": "Find three-bedroom properties in Vesu",
  "domain": "BUYER",
  "action": "SEARCH_PROPERTIES",
  "data": {
    "city": "Surat",
    "location": "Vesu",
    "bedrooms": 3
  }
}
```

The gateway can generate request and conversation IDs when omitted, but callers should send stable IDs for tracing and conversational continuity. The current gateway trusts the supplied `user_id` and `user_role`; this is **not a secure identity mechanism**.

## 4. Technology and data

| Area | Current implementation | Important distinction |
|---|---|---|
| Client/UI | Lovable is described in the report | UI source is not in this repository |
| Automation | n8n workflows | Connected live drafts are all inactive |
| LLM gateway | OpenRouter; orchestrator uses a Nemotron model configuration | No Gemini model is configured in the live gateway; previous choice was to keep current model settings |
| Property/customer/CRM data | Airtable | Current workflows refer to the existing project base; the supplied separate test base is not wired in |
| Buyer conversation state | n8n Data Table nodes in the Buyer Agent | Not the PostgreSQL long-term memory described as future architecture |
| Email/calendar/files | Gmail, Google Calendar, Google Drive OAuth credentials in n8n | Real write tests have not been completed in this pass |
| Knowledge | Notion search, page Markdown retrieval, grounded LLM synthesis | The workflow is not a vector/embedding-based RAG implementation |
| Authentication/audit | Not configured in these workflows | Supabase Auth, PostgreSQL audit, and pgvector are report architecture/plans, not verified integrations |

Never put credentials, API tokens, OAuth secrets, invitation URLs, or user secrets in workflow exports or project documentation. Keep credentials inside n8n.

## 5. Live workflow inventory

All workflow IDs below are from the connected n8n project folder. **Every listed workflow is inactive as of the snapshot date.** “Verified” refers only to the described test class, not full production readiness.

| Workflow (n8n ID) | Responsibility and expected route | Evidence / current test status |
|---|---|---|
| Main Orchestration (`Ubh6SvVJnoynzBj0`) | Webhook, validation, OpenRouter routing, response formatting, domains Buyer, Sales, Seller/Property, Matching, CRM, Communication, Knowledge | Pinned gateway routes tested. Approval gate now blocks writes and preserves `approval_required`. No real Main-to-child E2E because children are inactive and webhook has no auth. |
| Buyer Agent (`8dCBJ0xhW0Gpnk6z`) | Conversational buyer intent, context/memory, calls Buyer Property Search | Request/route behavior exercised in prior targeted tests; live end-to-end gateway path is blocked by inactive child workflows. |
| Sales Agent (`MdiloqcQjEGMNgyd`) | Validates sales role and decides whether lead data is needed; calls Get My Leads | Seller-role rejection verified with a pinned run after fixing the former seller-to-agent coercion. Genuine authorized agent lead route is not fully E2E verified. |
| Buyer Property Search (`3EQddcood3fA3q2F`) | Validates criteria, searches and filters properties, ranks results, handles no-match cases | Prior live search in Vesu returned six eligible properties; no-match/unverified-property cases were exercised. These do not prove the Main-to-Buyer chain. |
| Matching Engine (`7jB6vDDAd26dagkr`) | Reverse property-to-buyer match; property eligibility, active buyers, deterministic ranking/scoring, AI explanation | Prior live match returned ranked candidates with IDs and scores. Full caller-to-gateway integration remains unverified. |
| Property Management Master (`CfM89mSTooLXL5Du`) | Routes seller property actions: add, list, get one, update, change status | `GET_PROPERTY` was added and its validation/routing tested with pinned child outputs. Master calls inactive children, so no complete live route. |
| Add Property (`sbtL4YHJ4LDfpst9`) | Validates and creates a seller property listing; duplicate handling | No verified live create/cleanup cycle. Treat as unverified. |
| Get My Properties (`sQUzNst7ryZtnm8b`) | Returns only seller-owned properties; now also supports owner-filtered `GET_PROPERTY` | Pinned tests returned an owned property, hid a different owner's property, rejected missing ID, and returned seller-owned list data. Airtable search was pinned in these tests. |
| Update Property (`O350PMOJj8YZpHOZ`) | Ownership check, partial update field allowlist, duplicate/update protections | Unauthorized, duplicate, validation, and partial-update paths were exercised; several used pinned Airtable results. Do not treat as proof of a real safe Airtable write. |
| Change Listing Status (`2a0FwoDC7d61Qa66`) | Ownership check and lifecycle transition validation | Workflow logic is present; no end-to-end Airtable status mutation and read-back have been verified in this pass. |
| User Management (`8C8Ik1LJ3RyK4rBF`) | Add buyer, update buyer, get buyer/seller profile, update seller profile | Buyer/seller profile reads were previously performed live. Buyer creation field mapping was pinned-tested (email and requirements). Real create/update verification and caller authorization remain open. |
| Get My Leads (`nFMypBbgGuDlnoNF`) | Retrieves the requesting agent's leads and scores/ranks them | A previous seller-ID lookup returned no leads and the empty-result response was hardened. The Sales Agent now rejects seller roles; an authorized agent's live lead route still needs verification. |
| CRM (`iiUdVD1C3jnwjh3m`) | Contact, lead, activity, conversation-to-lead, and CRM profile operations | Branch cases were exercised; most create/update tests used pinned Airtable outputs. Real writes, persistence, and cleanup remain unverified. |
| Google Workspace (`lZKs0PURwJUje94k`) | Gmail send/search; Calendar create/update/cancel/get; Drive upload/download/search/folder operations | Gmail and Drive search were previously exercised live. Calendar and Drive file writes mostly used pinned outputs. No email was sent in the approval-gate tests. |
| Knowledge + Notion (`SC50mwE42COefCqU`) | Validates question, searches Notion, fetches Markdown, grounds an LLM answer, handles no match | Valid/no-match/invalid branches were tested with pinned Notion/LLM data. This does not verify live Notion permissions or LLM behavior. No local export exists yet. |

### Property lifecycle and matching details

The status workflow is designed around `DRAFT`, `PENDING_VERIFICATION`, `AVAILABLE`, `RESERVED`, `SOLD`, and `INACTIVE`. Moving to `AVAILABLE` requires a verified property, and transitions are restricted by workflow code. Test each allowed and blocked transition against a disposable record before relying on it.

The report's reverse scoring model is:

| Criterion | Weight |
|---|---:|
| Location | 30 |
| Property type | 20 |
| Bedrooms | 20 |
| Budget | 20 |
| Possession | 10 |

The live lead-scoring code currently weights engagement 25%, intent 30%, urgency 20%, status 15%, and contact recency 10%. Although the report describes budget, location, and property preferences as scoring inputs, the observed formula does not explicitly score those criteria. Align implementation and report before calling lead scoring fully conformant.

## 6. Test evidence and interpretation

### Evidence labels

- **Live read:** a connected workflow read a real service in a prior targeted test; it does not imply gateway E2E.
- **Pinned/simulated:** external-service nodes were supplied fixed outputs; only the downstream workflow logic is exercised.
- **Not verified:** no reliable evidence of a complete successful run for that operation.
- **Blocked:** cannot safely or technically run until access, activation, or test data prerequisites exist.

### Tests already observed

| Area | Outcome | Limits |
|---|---|---|
| Main validation and unsupported domain | Controlled error response observed | Pinned/model-simulated gateway tests |
| Main low-risk routing | Buyer search and property retrieval routes observed | Child outputs pinned; not real child invocation |
| Main write/approval gate | Send-email and CRM-create mock outputs were not called; final result states action not executed | Verifies gateway logic only; no approval workflow exists |
| Property `GET_PROPERTY` | Owned property returned; other-owner property returned as not found; missing ID rejected | Airtable search pinned |
| Property `GET_MY_PROPERTIES` | Only matching owner included in output | Airtable search pinned |
| User Management | Buyer/seller profile reads observed live; buyer-create response mapping tested | Create node output was pinned; no real new profile proven |
| Buyer Property Search | Live query returned six eligible Vesu results; no-match/unverified cases also tested | Not the full Main-to-Buyer chain |
| Matching Engine | Live ranked results with identifiers/scores observed | Not full orchestrated E2E |
| Sales role validation | Seller role rejected by Sales Agent after the coercion fix | Pinned input; identity is still caller-supplied at gateway |
| Google Workspace | Gmail and Drive searches observed live | Calendar changes, Drive writes, and sent email not proven live |
| CRM | Multiple action/validation branches exercised | Most writes used pinned Airtable output |
| Knowledge | Valid, no-match, and invalid outputs tested | Notion/LLM outputs pinned |
| Full multi-workflow E2E | **Not passed / not completed** | Every live workflow is inactive; Main-to-child execution cannot be established safely |

Pinned runs must never be reported as proof that an external record was created, changed, emailed, scheduled, or uploaded. Record real integration evidence separately, including request ID, workflow execution ID, test record ID, read-back confirmation, and cleanup result.

## 7. Safe end-to-end test plan

Do not use production customer/property data. First create an isolated test environment:

1. Create a dedicated Airtable test base with the required `Users`, `Properties`, `Leads`, `Contacts`, and `Activities` schemas.
2. Grant the n8n Airtable credential access to that base and update test workflow copies to use it. The separate base previously supplied is not currently connected; invitation URLs/tokens should not be reused from chat.
3. Use a dedicated test Google Calendar, Drive folder, and safe test recipient. Never use an uninvolved person's email.
4. Use synthetic IDs such as `qa-buyer-001`, `qa-seller-001`, `qa-agent-001`, `QA-PROPERTY-001`; avoid using real property IDs.
5. Keep the production gateway inactive until authentication, access restrictions, and write approval are in place.

### Per-workflow tests

For each workflow, test a valid request, missing required values, wrong role, unknown action, empty lookup, malformed external response, and external-service error. Use n8n pinned-data tests first for deterministic logic, then a dedicated test copy and sandbox credentials for real integration tests.

Minimum cases:

- **Gateway:** missing identity, missing message/action, unknown domain/action, invalid JSON from model, model timeout, read routing, approval-required response, and final response metadata.
- **Buyer:** new conversation, follow-up refinement, persisted requirements, no results, invalid criteria, unverified listing excluded, and an explicit test that one user's conversation state is not returned to another user.
- **Matching:** eligible/ineligible property, no active buyers, missing requirements, equal scores/ties, expected weights, deterministic ordering, and score bounds.
- **Property:** create one disposable listing; read own vs another owner's listing; reject unauthorized update; test one-field partial update and read back every untouched field; duplicate create/update; all allowed and blocked status transitions; reject `AVAILABLE` unless verification is complete.
- **User Management:** add buyer, each profile read, partial update, empty update, wrong role, not found, and verify requirements are stored once (not double encoded).
- **Sales:** authorized agent with leads, no leads, different agent cannot see another's leads, incomplete CRM fields, score/rank order, and verify the actual scoring fields align with the report.
- **CRM:** contact create/update/upsert, lead create/update, conversation-to-lead, follow-up activity, profile read, not found, and partial update preserving unspecified fields.
- **Google Workspace:** invalid email/event/file inputs; send only to a safe test recipient; create/update/cancel/read an event in test calendar; upload/search/download a test file; folder-not-found and folder-create behavior; verify and delete test artifacts.
- **Knowledge:** real Notion result, no result, page retrieval failure, prompt-injection content in a page, unsupported answer, source URL integrity, malformed model JSON, and LLM/API timeout.

### Complete gateway-to-service E2E

After sandbox runs pass, activate only in a restricted test environment and test each domain through the actual webhook: client -> gateway -> specialist -> external test service -> response. Verify that:

- The authenticated identity comes from a verified token or trusted server, never the request body.
- The same request/conversation IDs survive all workflow boundaries.
- Every error returns a structured failure, not a success-shaped response.
- A blocked action does not invoke its child or external side-effect node.
- A permitted approval reaches an approval record, and only the authorized approver can resume it.
- Read-back confirms each write; cleanup removes test records and files.

The current drafts cannot pass this stage yet.

## 8. Limitations and discrepancies

1. **No authentication:** the Main webhook has no credential and uses caller-supplied `user_id`/`user_role`. Role checks and owner comparisons are not sufficient if the caller can spoof the identity.
2. **No private ingress:** the current webhook uses a temporary `trycloudflare.com` address. It is not a stable or authenticated production boundary.
3. **All workflows inactive:** the Main gateway and all 14 other live workflows are drafts. Real orchestration through inactive child workflows is unavailable.
4. **Approval is a hold, not a process:** writes now return `approval_required`, but no approval UI/queue/authorized callback exists. Writes through the gateway are intentionally not functional until this is implemented.
5. **No isolated Airtable test environment attached:** the workflows use the existing Airtable project base. The separately supplied test base/invitation was not connected.
6. **Exports are stale:** 14 local exports do not match the 15 live drafts. The local Main has a Knowledge-unavailable branch; the live workflow has Knowledge and the approval gate. The live Property Management Master now supports `GET_PROPERTY`, which is absent from the local action list. Live versions should be exported and reconciled deliberately; do not overwrite existing uncommitted local changes blindly.
7. **Notion search is not vector RAG:** the live Knowledge workflow searches pages and retrieves Markdown; embeddings/pgvector are not implemented.
8. **Memory differs from the report:** buyer state uses n8n Data Table nodes; Supabase/PostgreSQL long-term memory and audit logging are not implemented.
9. **Lead scoring/report mismatch:** the current deterministic weights emphasize engagement, intent, urgency, status, and recency; budget/location/property-preference fit is not explicitly included as the report describes.
10. **Error monitoring is incomplete:** there is no verified shared production error/alert workflow or operational dashboard.
11. **Model/provider constraint:** the current OpenRouter configuration is retained; Gemini is not configured in the live orchestrator. Model availability/pricing should be verified before deployment.
12. **No local frontend or automated test harness:** this repository contains workflow JSON exports and documentation, not the Lovable application or CI tests.

## 9. Remaining work — recommended order

### P0 — Security and deployment boundary

- Choose and implement authenticated ingress (for example, verified Supabase JWT or an authenticated trusted backend proxy).
- Derive user ID, role, organization, and permissions from verified identity claims; ignore body-supplied identity for authorization.
- Add organization/tenant scoping and ownership enforcement to all data reads/writes, not only property updates.
- Replace temporary public tunnel with a stable HTTPS endpoint behind the chosen access boundary.
- Keep every workflow inactive until these checks are verified.

### P1 — Safe writes and reliable integrations

- Connect a dedicated Airtable test base and sandbox credentials.
- Implement an approval record + authenticated approval/resume flow, or explicitly keep all write routes disabled.
- Verify child-workflow activation/permissions in a non-production project.
- Perform real E2E writes and read-back for property, user, CRM, Calendar, and Drive operations; only send email to a controlled test mailbox.
- Add consistent error responses, retries/timeouts where appropriate, request correlation, and an error alert/log path.

### P2 — Correctness and conformance

- Bring the live lead score into alignment with the documented factors, or revise the report to accurately describe the shipped formula.
- Test tie-breaking, empty data, partial updates, invalid lifecycle transitions, API failures, and malformed LLM responses.
- Confirm every advertised domain/action maps to an implemented child route; User Management currently is not an explicit Main gateway domain.
- Verify Notion grounding and source attribution with real pages and adversarial content; decide whether vector retrieval is in scope.

### P3 — Release hygiene and user onboarding

- Export the 15 live workflows, reconcile the local JSON exports without discarding existing modifications, and add the Knowledge export.
- Keep credentials out of exports; validate the imported copies in a staging n8n project.
- Document stable endpoint, client payload/response schema, roles, approval UX, recovery steps, and test fixtures.
- Add repeatable workflow test cases and a release checklist before enabling production triggers.

## 10. Activation checklist

Do **not** mark the system production-ready until every item is checked:

- [ ] Trusted identity/authentication verified; caller cannot spoof another user/role.
- [ ] Tenant and record ownership checks verified across every domain.
- [ ] Stable restricted HTTPS endpoint configured; no public unauthenticated tunnel.
- [ ] Approval-and-resume flow implemented for consequential actions.
- [ ] Separate test base and external sandbox accounts configured.
- [ ] Each workflow's valid/invalid/error cases pass; each real integration has a read-back/cleanup receipt.
- [ ] Full client-to-service E2E passes for every advertised domain.
- [ ] Error reporting, timeouts, retries, and operational monitoring verified.
- [ ] Local exports match the tested live versions; secrets are absent.
- [ ] Rollback/deactivation steps and an accountable operator are documented.

## 11. Useful local files

- Workflow exports: repository root (`*.json`).
- [README.md](./README.md): project overview and quick readiness warning.
- This guide: architecture, test plan, and work remaining.
- Project report: supplied separately by the project owner; it is not included in this repository.
