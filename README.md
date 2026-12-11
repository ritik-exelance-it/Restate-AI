# RESTATE AI

RESTATE AI is a real-estate operations prototype that lets buyers, sellers, and sales teams express requests in natural language. An n8n gateway classifies the request, routes it to a specialist workflow, and uses Airtable, Google Workspace, and Notion for operational data and actions.

> **Readiness:** This is a showcase prototype, not a production service. As of 2026-12-11, all 15 workflows in the connected n8n folder are inactive. The gateway has no authentication and trusts identity fields supplied in its request body. Do not publish it or expose it to users until the security and deployment blockers in [PROJECT_GUIDE.md](./PROJECT_GUIDE.md) are resolved.

## What it is for

Real-estate work is spread across property records, customer profiles, leads, email, calendars, files, and internal procedures. RESTATE AI aims to give users one conversational entry point for:

- Searching properties and refining buyer requirements.
- Matching buyers to properties and properties to buyers.
- Managing seller-owned property listings and lifecycle status.
- Retrieving and prioritizing sales leads.
- Performing CRM, Gmail, Calendar, and Drive operations.
- Answering company questions using Notion content.

The design principle is **AI interprets; deterministic workflows validate and execute**. Models should explain verified data, not invent it or write directly to business systems.

## Architecture at a glance

```text
Lovable or another client (not included in this repository)
        |
        | HTTPS request
        v
n8n Main Orchestration webhook
  normalize -> validate -> OpenRouter intent/action -> approval gate -> route
        |
        +--> Buyer Agent --> Buyer Property Search --> Airtable Properties
        +--> Sales Agent --> Get My Leads --> Airtable Leads
        +--> Property Management --> property CRUD/status workflows --> Airtable
        +--> Matching Engine --> Airtable Users and Properties
        +--> CRM --> Airtable Contacts, Leads, Activities, Users
        +--> Google Workspace --> Gmail, Calendar, Drive
        +--> Knowledge + Notion --> Notion search/page content + LLM answer
```

The live workflows use Airtable as the operational store, OpenRouter for model access, Google Workspace for communications/productivity, Notion for internal knowledge, and an n8n Data Table for buyer conversation state. Supabase Auth, PostgreSQL audit/memory, and pgvector are described in the project report but are **not configured in the current workflow set**.

## Repository contents

This repository currently contains 14 local n8n workflow JSON exports. There is no application source, package manager manifest, or automated test suite here; the Lovable UI and connected n8n instance are external.

The connected n8n folder currently contains 15 workflows, including a newer `RESTATE AI - Knowledge + Notion` workflow that has no matching local JSON export. Several local exports are also behind the live drafts. In particular, the local [Main Orchestration export](./RESTATE%20AI%20-%20001%20-%20Main%20Orchestration%20-%20FIXED.json) does not contain the live Knowledge route or approval gate. Treat the live n8n drafts as the current implementation, not these JSON exports, until they are reconciled.

## Current status

- **Live n8n workflows:** 15 found; all inactive.
- **Local exports:** 14 JSON files; static JSON/connection checks passed, but they are not fully synchronized with live drafts.
- **End-to-end readiness:** Not demonstrated. Inactive child workflows prevent a real Main-to-specialist run.
- **Write protection:** The live Main Orchestration draft now blocks write/destructive/high-risk actions with `approval_required`. There is no approval-and-resume workflow yet.
- **Security:** No webhook authentication or trusted user-identity verification is configured.
- **External tests:** Some live read-only lookups have been exercised; many other tests used pinned node outputs that simulate external services. Pinned tests do not prove Airtable writes, email sends, Calendar changes, or Drive uploads.

See [PROJECT_GUIDE.md](./PROJECT_GUIDE.md) for the full workflow inventory, test evidence, safe test procedure, limitations, and work remaining.

## Safe starting point

1. Review the current n8n folder and confirm the 15 workflow statuses.
2. Keep the workflows inactive while the public webhook is unauthenticated.
3. Use a disposable Airtable test base, test calendar, test Drive folder, and safe email recipient for integration tests.
4. Use n8n pinned-data tests to verify validation and transformation logic; label these as simulated tests.
5. Do not use real customer records or external recipients in tests.
6. Do not put API keys, OAuth tokens, invitation links, or credentials in these JSON files or in this repository.

There are no local build or test commands. Workflow validation and execution are performed in the connected n8n instance.
