# Implementation checklist

Use the [v2 design](phase-1-architecture.md) and [learning roadmap](learning-roadmap.md) alongside this checklist. Tick an implementation item only after its verification passes.

## Personal course on the learning branch

- [x] Launch at the dashboard with the sandbox available separately. Confirm no portal request is issued on dashboard load.
- [x] Complete six live guided lessons. Check the challenge, code excerpt and trace for each topic.
- [x] Verify saved completion after a reload and a separate progress reset.
- [x] Verify [the guide](start-here.md) prints as two A4 pages and that technical terms support keyboard, touch and pointer interaction.

## Phase 0 and Phase 1

- [x] Environment assumptions recorded (see the architecture document, section 0)
- [x] Architecture and learning design approved

## Phase 2: monorepo and tooling

- [x] npm workspaces
- [x] Strict TypeScript, with shared packages barred from Node.js and browser globals
- [x] `.gitignore`, `.gitattributes`, `.env.example`
- [x] Test runner (Node.js built-in runner through `tsx`)
- [x] Generated `package-lock.json` and verified a clean `npm ci` on Node 24.24.0
- [x] ESLint and Prettier, including a guard against importing Node modules in shared code
- [x] [GitHub Actions run](https://github.com/adamhearst5-byte/api-learning-lab/actions/runs/50796869187) for lint, formatting, type-check and tests

### Deviations from the brief

- **Test runner.** The brief names Vitest or Jest. The shared packages use Node's built-in test runner instead, because they have no framework to test and it needs no extra dependency. The React portal uses Vitest and Testing Library.
- **Zod version.** Retained 3.25.76, the latest 3.x release at lockfile generation. Moving to 4.x is a separate contract migration.

## Phase 3: fictional downstream REST APIs

- [x] Transport contracts for all six fictional services (`packages/validation`)
- [x] Synthetic fixtures, tested against the contracts (`packages/fixtures`)
- [x] Framework-free request pipeline: authentication, audience, routing, method, scope
- [x] Learner Context API (profiles and sessions)
- [x] Module Catalogue API
- [x] Study Progress API
- [x] Support Request API with idempotency, state rules, `X-Channel` and notifications
- [x] 58 tests passing; strict type-check clean
- [x] Four Express apps in `apps/local-apis` sharing one HTTP adapter, with nine additional socket-level tests
- Live identity provider integration is an optional external extension. The course uses fictitious signed examples in the identity workshop and demo labels in the portal.
- [x] Eight requests passed against the local hosts with Bruno CLI 4.4.0, including 401, 403 and an idempotent replay

## Phase 4 — GraphQL backend for the portal

- [x] Apollo Server and Express on loopback with a shared TypeScript schema, resolvers, services, API client and mappers
- [x] Read a learner profile, study modules and support requests. Create a support request with an idempotency key
- [x] Validate incoming variables and downstream data. Preserve partial results when a sibling field fails
- [x] Cache local application grants by audience and scope, with early renewal and concurrent request sharing
- [x] Run the [first exercise](first-graphql-request.md) with the five GraphQL requests in Bruno
- [x] Extend the portal operations for sessions, support updates, escalation, closure and notifications
- [x] Pass safe correlation metadata to the REST handlers and expose it on every GraphQL error
- [x] Verify the three-second REST timeout, quota handling and one bounded grant refresh for eligible reads. Prove that mutations are never replayed automatically
- [x] Test fixed downstream stubs and the gateway transport against the same contracts
- [x] Verify direct and gateway routing with Bruno. Signed credentials are tracked separately under Phase 7.

Study Progress remains available through REST only for the Phase 17 exercise.

## Phase 5 — React adviser portal

- [x] Run the portal through Vite, Apollo Client and the local GraphQL endpoint
- [x] Generate typed operations from the BFF schema. Verify Apollo Link headers and cache behaviour
- [x] Verify learner selection, module filtering, adviser sessions, request changes and notifications in Chromium
- [x] Keep UI state in Zustand. Reset account data and prevent delayed responses from entering a different account’s history
- [x] Test loading, empty and partial results, render recovery, failed requests and idempotency keys with Vitest and Testing Library
- [x] Exercise desktop and mobile layouts with both direct and gateway routing. Verify the local simulation label and read-only controls

## Phase 6 — request timeline and HTTP inspector

- [x] [Trace a failed lookup](trace-a-request.md) by correlation ID and compare the browser, BFF, gateway and REST evidence
- [x] Distinguish skipped and unavailable stages, cached views, parallel fields and read retries
- [x] Verify trace access by account and session, event redaction, expiry, eviction and size limits
- [x] Verify desktop and mobile navigation and compare REST errors with GraphQL errors and HTTP status

## Phases 7–18 · browser curriculum

Each tick covers a verified learning exercise. The [edition comparison](browser-edition.md) distinguishes actual shared code from simulation. The Node edition remains available for real HTTP practice.

- [x] **7A** Check scopes and assignments in the sandbox. Exchange a one-use code with PKCE and validate short-lived signed examples in the identity workshop.
- [x] **7B** Exercise expiry, audience checks, a retired key, concurrent grant acquisition and cache renewal.
- [x] **7C** Rehearse the MSAL lifecycle with a fictional account, silent acquisition, interaction recovery and sign-out. No external sign-in.
- [x] **8** Repair five query failures and cover the 12 debugging topics with 14 repeatable regression cases.
- [x] **9** Run four paired REST and GraphQL comparisons in the browser. Verify the local Bruno collections in direct and gateway modes.
- [x] **10** Use six lesson excerpts, the architecture diagram and the searchable IDE walkthrough. Only reviewed static files are embedded.
- [x] **11** Verify revision scheduling, 79 glossary entries, progress decoding and reset.
- [x] **12** Check four response scenarios, schema and fixture behaviour, shared services and the Playwright browser run.
- [x] **13** Observe readiness, liveness, counters and redacted events during an outage and graceful shutdown exercise.
- [x] **14** Model private services and the single exposed edge, including direct, gateway and stub routing. No Docker installation.
- [x] **15** Open the packaged page offline and refresh a nested route on a test static host. Check for unintended network requests.
- [x] **16** Practise seven release decisions. Review the specific keyboard, permission and data-handling checks in [verification notes](browser-edition.md).
- [x] **17** Leave Study Progress REST-only in the starter. Verify six mapping outcomes and the [independent worked solution](https://github.com/adamhearst5-byte/api-learning-lab/tree/phase-17-study-progress-reference).
- [x] **18** Exercise all four assessment incidents, regression evidence and the [revision plan](final-assessment.md).

## External extensions

No Microsoft tenant, real MSAL SDK connection, live container cluster or hosted Pages site is configured. The browser exercises cover the corresponding concepts. Formal security, dependency and accessibility audits remain outside the simulation.
