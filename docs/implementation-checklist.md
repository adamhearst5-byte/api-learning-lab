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
- [ ] Real token verification (arrives with the identity provider in Phase 7; tests use a stand-in)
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

## Phases 7 and 8 — identity and debugging exercises

- [x] **7A** [Compare scope and learner assignment decisions](../README.md#try-the-first-phase-7a-permissions-exercise) with local labels. Verify partial results and prevent unassigned writes
- [ ] **7A** Run the account-free PKCE simulation. Test the inbound gateway, BFF signature and claims verification with signed adviser tokens
- [ ] **7B** Test application grants through the downstream gateway, including key rotation, expiry, wrong audience and parallel acquisition
- [ ] **7C** In the optional local MSAL workshop, verify account selection, silent acquisition, interaction recovery and sign-out with an isolated test identity. Keep this separate from CI
- [x] **8** Predict and repair five read-only failures in the debugging lab. Verify schema, caller, validation, assignment and missing-record cases
- [ ] **8** Cover each [debugging scenario](learning-roadmap.md#debugging-practice) with a deterministic test and a learner-facing exercise

## Phases 9 to 18 — learning tools and delivery

- [x] **9** Compare four direct and GraphQL cases with the optional gateway on and off using curl
- [ ] **9** Run the extended Bruno and curl exercises in the supported synthetic environments
- [x] **10** Verify the local architecture explorer and six source excerpts use only explicitly listed teaching files
- [x] **11** Test local revision scheduling and learner progress reset
- [x] **12** Predict and test response status, field error and result shape in four live scenarios
- [ ] **12** Pass schema, stub, cross-host and Playwright exercises using fictional accounts
- [ ] **13** Verify logs, metrics, readiness and shutdown under failure
- [ ] **14** Start the private Compose stack from a clean checkout and test the single published entry point
- [ ] **15** Verify Pages navigation, simulation labels and absence of live identity configuration
- [ ] **16** Record security, accessibility and dependency review evidence
- [ ] **17** Keep Study Progress unintegrated in the starter. Verify the reference exercise on its separate branch
- [ ] **18** Rehearse the final independent assessment and publish the revision guide
