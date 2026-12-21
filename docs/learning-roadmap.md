# Study Support Portal learning roadmap · v2

**Goal** — Given a failing portal action, locate the first incorrect decision, explain the evidence, fix the right layer and prove the fix with a test. Then integrate a new REST service independently.

[Architecture](phase-1-architecture.md) · [Verified build progress](implementation-checklist.md) · [Run the lab](../README.md#start-the-lab)

## Start the personal course

[Open the browser edition](start-here.md) and choose **All 18 phases**. The six lessons introduce the concepts. Each phase card links to a task and a file you can inspect in an IDE. Phase ticks record your own assessment separately from the six scored lessons.

| Phases | Browser path |
|---|---|
| 1–6 | Explore the architecture, search source, compare responses and follow a trace |
| 7 | Use Web Crypto with temporary fictional keys, check permissions and practise the MSAL lifecycle |
| 8–12 | Debug live in-memory queries, compare curl and Bruno examples, run 14 fault regressions and practise recall |
| 13–16 | Run an outage, change routing, simulate deployment and review a release. Refresh a nested route in the standalone file |
| 17–18 | [Integrate a sample response and tackle four shuffled incidents](final-assessment.md) |

All phases have a browser activity. The deeper engineering targets below include optional live environments. The [verification record](browser-edition.md) identifies which boundaries are simulated. No credentials, Docker or terminal are needed.

Use the [apprentice practice sheet](practice-sheet.md) to record a prediction, run the request and explain the evidence. When a term is new, select its dotted underline or use the [glossary](http://127.0.0.1:5173/learn/glossary).

## Start with a question you can answer today

An adviser sees no modules. Is the learner missing, is their list empty, or did a service fail?

1. Use Phase 9 → **Run both requests**. With the optional Node edition you can also run the [first GraphQL exercise](first-graphql-request.md). Compare the REST and GraphQL responses for the same learner in Bruno. Record the HTTP status, the value of `data.studyModules` and every error code.
2. Find `studyModules` in the [resolver](../packages/bff-core/src/index.ts). Follow it through the [service](../packages/bff-core/src/services.ts) and [client](../packages/bff-core/src/client.ts). Explain where the learner ID is checked and where `credit_value` becomes `credits`.
3. Run the sixth lesson twice with the same key or compare the two writes in the GraphQL collection. Explain which call reaches the REST API and what prevents a repeated create from producing a second record.
4. Read the [partial-result test](../apps/demo-bff/test/graphql.test.ts). Sketch a screen that preserves the support list when the module field fails.
5. [Trace a request](trace-a-request.md) from the portal. Use the correlation ID to recover a failed lookup. Compare the direct, gateway and cached paths.

The current launcher uses public demo labels. The exercises below describe the target curriculum. No account is needed for the core path. An isolated Microsoft Entra ID test tenant is optional for hands-on MSAL practice.

## What to practise and how deeply

| Target | Demonstration of competence |
|---|---|
| Working knowledge | Draw the portal and both gateway positions. Explain React state, Apollo cache ownership, environment selection, API registration, consent and app roles. |
| Independent implementation | Build a typed query, a guarded write, a mapper, an authentication link and a permission check. Implement the application grant cache and prove concurrent calls share a renewal. |
| Independent debugging | Identify a failing hop using DevTools, Bruno and a correlation ID. Distinguish a preflight problem, rejected token, denied record, malformed response and partial GraphQL failure. |
| Advanced understanding | Explain PKCE, delegated and application permissions, token lifetimes, key rotation and when a user-delegated downstream call would change the design. |
| Awareness | Compare On-Behalf-Of (OBO), dependency injection frameworks, API versioning, queues, circuit breakers, Helm and Kubernetes. These are extension topics. |

## The 18 phases

Each phase pairs a build milestone with a task the learner can perform. The [checklist](implementation-checklist.md) distinguishes working features from planned exercises.

### 1–4 · Trace the request in code

| Phase | Build focus | Exercise and pass criterion |
|---|---|---|
| 1 | Portal and trust boundaries | Draw the path from an adviser click to the catalogue. Mark who can see each credential and who owns each data set. |
| 2 | TypeScript workspaces and CI | Run the clean checks. Explain why importing a browser or Node runtime into shared business logic would break one host. |
| 3 | Four fictional REST services | Use Bruno or curl to compare a healthy response, a wrong audience and a missing permission. Describe a route using HTTP and OpenAPI terms. |
| 4 | GraphQL BFF and contracts | Follow a session and a support request through a resolver, domain service, client, Zod schema and mapper. Test a changed DTO, a timeout and an idempotent retry. Preserve successful sibling fields. |

### 5–8 · Build the portal and isolate failures

| Phase | Build focus | Exercise and pass criterion |
|---|---|---|
| 5 | React, Apollo Client and TypeScript | Generate typed documents from the schema. Use Apollo Link to attach headers. Compare fetch policies, normalised cache entries and Zustand UI state. Verify loading, empty, partial, render-error and accessible recovery states with Vitest and Testing Library. |
| 6 | Request inspector and 22-stage timeline | Locate a failed action from its correlation ID alone. Match browser, BFF and REST evidence, identify changing request IDs, explain missing stages and compare the lab trace with W3C trace context. |
| 7 | Identity, permissions and gateway policies | Complete the [identity exercises](#identity-exercises). Show that an adviser can read an assigned learner while a different operation or record is denied. Trace the application's separate grant. |
| 8 | Break the API | Predict the failing layer, run one fixed scenario and recover. Produce one regression test per scenario from the [practice table](#debugging-practice). |

### 9–12 · Reproduce and verify

| Phase | Build focus | Exercise and pass criterion |
|---|---|---|
| 9 | Bruno, curl and browser tools | Reproduce a browser operation with synthetic variables. Compare direct REST, GraphQL and gateway responses. Saved collections contain no credentials. |
| 10 | Source and architecture explorers | Move from a failed trace event to the relevant source symbol and its test. Prove that only approved teaching files are visible. |
| 11 | Quizzes, glossary and spaced revision | Explain a missed concept from memory, repeat it on schedule and verify that progress stays local and can be reset. |
| 12 | Contract and browser automation | Use WireMock-style deterministic stubs for 403, 409, 429, slow and malformed responses. Check GraphQL documents against the schema. Run the same operations in local and simulated hosts. Use a Playwright page object to sign in as a fictional adviser and create a request exactly once. |

### 13–16 · Operate both modes

| Phase | Build focus | Exercise and pass criterion |
|---|---|---|
| 13 | Structured logs and health | Reconstruct a failed action using redacted logs. Compare health, readiness, metrics and learning traces. Explain how OpenTelemetry spans could represent the same action. |
| 14 | Docker Compose, Nginx and configuration | Start from a clean checkout on Windows. Compare direct, stub and gateway configurations. Verify that only the edge port is published and that the UI bundle contains no secrets. |
| 15 | GitHub Pages simulation | Refresh a nested learning route, compare results against the local lab and identify each simulated hop. Verify there are no external sign-in requests. |
| 16 | Security and accessibility review | Test record-level permissions, CORS, CSRF controls, query limits, secret redaction, dependencies and keyboard recovery. Attach redacted pass or fail evidence for each check. |

### 17–18 · Work independently

| Phase | Build focus | Exercise and pass criterion |
|---|---|---|
| 17 | Study Progress capstone | The starter exposes REST only. Independently integrate the service through the BFF and portal, then demonstrate success, empty data, denial and malformed data. Keep the reference solution on a separate branch. |
| 18 | Revision and final assessment | Diagnose an unseen scenario without hints. Explain the first failure, provide a redacted trace, make a minimal change and show a regression test. Use the results to choose revision topics. |

## Identity exercises

Use the [authentication design](phase-1-architecture.md#6-authentication-design) for the two trust boundaries. Practise the account-free route first. Record whether the evidence came from simulation or the optional live workshop.

### A. Adviser session and protected API

- Choose a fictional adviser. Follow the authorisation code and PKCE exchange. Label the ID token, the BFF access token and the application grant by recipient and purpose.
- Inspect a synthetic JWT offline. Explain `iss`, `aud`, `exp`, `nbf`, `kid`, scopes and roles. Use test keys to verify signature rejection and JWKS rotation.
- Test missing credentials, a valid identity lacking the write scope and a valid scope for an unassigned learner. Prove denied writes cause no downstream change.

### B. BFF and downstream gateway

- Trace two concurrent module reads. Count grant acquisitions and REST calls. Repeat after expiry and explain the early renewal margin.
- Compare an inbound rejection with a downstream quota decision. For a downstream 401, allow one bounded refresh and retry on an eligible read. Demonstrate that no write is automatically repeated.
- Explain how a client credentials grant differs from OBO. Decide which identity each fictional service needs to recognise.

### C. MSAL rehearsal and optional external extension

In the browser, choose **Rehearse MSAL**. Simulate sign-in, request silent acquisition, require interaction and recover once. Sign out. The following optional extension describes an independent live integration. Use a separate test tenant and invented test accounts. Keep configuration local. Shared CI and the Pages demo run with simulation only.

1. Register the SPA and BFF API, select the local redirect URI, expose scopes and review consent. Explain why the browser has no client secret.
2. Connect MSAL Browser and MSAL React to the portal. Select an account, compare popup and redirect, and acquire a BFF access token silently through the Apollo link chain.
3. Exercise interaction-required recovery. Verify that no business request leaves the browser until access is restored. Show that switching accounts clears cached learner data.
4. Sign out and remove the local test configuration. Submit only redacted outcomes. Record actual MSAL integration separately from simulated practice.

## Debugging practice

Use synthetic scenarios only. Start with the symptom, choose an observation and predict the next step. The separate `X-Channel` mystery is intentionally left unsolved.

| Symptom | Evidence to collect | What to demonstrate |
|---|---|---|
| Sign-in repeats | Account selection and interaction state | One recovery prompt and no request loop |
| Request leaves without authorisation | Acquisition outcome and header presence only | Compare a simulated dropped header with stopping before dispatch |
| Browser cannot send the POST | DevTools preflight and origin policy | Distinguish an OPTIONS rejection from a resolver error |
| HTTP 400 before execution | Required metadata and middleware order | Locate a missing tracking header in the strict exercise |
| HTTP 401 after sign-in | Synthetic issuer, audience, validity window and key ID | Distinguish the wrong recipient from expiry or key rotation |
| One operation is denied | Scope, record assignment and last active stage | Distinguish HTTP 403 from a GraphQL permission error |
| HTTP 200 with an incomplete panel | All error paths and remaining data | Preserve the working fields and show a support reference |
| Requests fail after idle time | Grant expiry and acquisition count | Show one renewal for simultaneous requests |
| Slow response or HTTP 429 | Deadline, gateway decision and retry advice | Stop within budget and avoid repeating an unsafe write |
| Duplicate support request or conflict | Operation key and resulting record IDs | Distinguish identical replay, changed content and invalid state |
| Unexpected field shape | Typed operation, REST contract and mapper | Locate schema drift and add a failing fixture |
| Behaviour changes by environment | Active mode and safe configuration summary | Identify the wrong host or issuer without printing credentials |

For each exercise, record the expected result, actual result, first failing boundary, permitted evidence and regression test. Use invented identifiers. Keep raw tokens, cookies, account information and private configuration out of all submissions.
