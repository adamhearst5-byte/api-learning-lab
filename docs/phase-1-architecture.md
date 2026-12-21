# Study Support Portal architecture · v2

**Design revision of 21 December 2026.** This document describes the target lab. The [implementation checklist](implementation-checklist.md) records verified behaviour. The [learning roadmap](learning-roadmap.md) pairs each build phase with an exercise.

All advisers, learners, organisations, services and records are invented. Public technology names refer to the tools being taught. Use synthetic data throughout.

## 0. Choose a runtime

The [standalone browser edition](start-here.md) is the default course. Its only runtime requirement is a modern approved browser that supports JavaScript and Web Crypto on local files or HTTPS. Node, Docker, Git and a Microsoft account are unnecessary for the lessons. The built page uses fragment routes so its hosting directory can have any name.

The optional Node edition uses the version in `.nvmrc`. Run `npm run dev` for Vite, Apollo Server and four loopback REST listeners. Add `-- --gateway` to model an additional network hop. Both modes use demo labels for the portal. The identity workshop runs independently. Study Progress remains a REST-only challenge in the starter.

The infrastructure and tenant diagrams below describe the design being taught. The operations lab models the relevant decisions and failure modes in browser memory. Software installation and live account sign-in are outside the learning path.

## 1. One codebase, two modes

The portal has one business endpoint, `POST /graphql`. Only the BFF initiates downstream business requests. The learning tools can call isolated fixtures directly for comparison. A shared TypeScript core runs the schema, resolvers, services, contracts, mappers and fictional handlers. Hosts supply HTTP, clocks, IDs, token acquisition, verification and trace publishing. React, MSAL, Express and browser storage stay outside the shared packages.

### Infrastructure model in the operations workshop

```mermaid
flowchart TD
    UI["React and Apollo Client"] --> Edge["Nginx on loopback"]
    Bruno["Bruno"] --> Edge
    Edge --> Ingress["Inbound gateway"]
    Ingress --> BFF["GraphQL BFF"]
    BFF --> Outbound["Downstream gateway"]
    Outbound --> Context["Learner Context"]
    Outbound --> Modules["Module Catalogue"]
    Outbound --> Support["Support Request"]
    Progress["Study Progress"] -.-> Exercise["REST exercise only until Phase 17"]
```

The diagram shows business traffic. Section 6 describes the two token exchanges. Only Nginx publishes a port in the final Compose setup, bound to `127.0.0.1:8080`. It routes `/graphql` and `/learning` through the inbound gateway and exposes only the designated public endpoints of the fictional issuer under `/identity`.

The **inbound gateway** checks the adviser's access token, required headers and request limits. The **downstream gateway** is a separate policy exercise. It accepts only the BFF's application identity, routes to a fixed list of services, checks the intended audience and applies quotas. In the gateway exercise, the BFF has no direct business route to the REST listeners. The gateway forwards the token for the selected API, which verifies it independently. The two gateway roles can use the same proxy code with separate policies.

### Standalone file and static hosting

```mermaid
flowchart TD
    UI["React and Apollo"] --> Adapter["In-memory fetch adapter"]
    Adapter --> Graph["Shared GraphQL resolvers"]
    Graph --> Core["Services and contracts"]
    Core --> APIs["Fictional REST handlers"]
    APIs --> Store["Tab-local fixtures"]
    Adapter --> Trace["Redacted timeline"]
    UI --> Identity["Isolated sign-in exercise"]
    UI --> Ops["Operations simulator"]
```

The [build](../apps/learning-ui/build-web.ts) inlines the application, fonts, icon, styles and notices. The [adapter](../apps/learning-ui/src/browser/install.ts) handles supported calls and rejects unknown paths. The page blocks outgoing connections. Source links open only by user action. No Service Worker is needed. The simulated exchanges appear in the built-in inspector. For real network observations, run the Node edition.

## 2. Follow one request

An adviser opens **Modules** for `learner-001`. The client needs fresh data. These are the planned exchanges for `GetStudyModules` with an empty application token cache. The sequence groups the 22 teaching stages into five participants.

```mermaid
sequenceDiagram
    participant UI as Portal
    participant Entry as Edge and inbound gateway
    participant B as GraphQL BFF
    participant Out as Downstream gateway
    participant API as Module Catalogue
    UI->>UI: Create correlation ID and acquire BFF access token
    alt Interaction required
        UI->>UI: Pause and offer sign-in
    else Access token ready
        UI->>Entry: POST /graphql with adviser token and correlation ID
        Entry->>B: Forward checked request and permitted headers
        B->>B: Verify caller and authorise learner access
        B->>B: Request and cache application grant from lab issuer
        B->>Out: Read modules with application token and correlation ID
        Out->>API: Route request after policy checks
        API-->>Out: Return transport data or REST error
        Out-->>B: Forward result with hop metadata
        B->>B: Validate data and map fields or normalise errors
        B-->>Entry: GraphQL result with correlation ID
        Entry-->>UI: Return response
        UI->>UI: Render usable data and explain failed fields
    end
```

Apollo Client can answer a cached query without a network call. Record the cache decision. A failed sign-in ends the attempt in the browser. A failed transport check ends it before the resolver. A failed resolver may leave other fields usable.

### What the learner can inspect

| Stages | Evidence on the timeline |
|---|---|
| 1–3 | User action, typed operation and cache decision, account and silent acquisition outcome |
| 4–6 | Edge limits, inbound token and header checks, BFF request context |
| 7–9 | GraphQL parsing and validation, resolver input, operation and record permissions |
| 10–12 | Domain decision, application token cache lookup, grant request or reuse |
| 13–15 | Outbound HTTP request, gateway policy, REST authorisation and handler |
| 16–18 | Gateway response, client status and contract checks, mapping or safe error translation |
| 19–20 | GraphQL field completion, response and correlation ID through the edge |
| 21–22 | Apollo result and cache update, rendered state or recovery action |

A stage can have several events for sibling fields or repeated attempts. Mark skipped stages and stop at the actual failure. Never invent a successful downstream call.

---

## 3. Target monorepo structure

The current four hosts share `apps/local-apis`. The planned service entries below describe independent deployment units. They reuse that adapter and the same fixtures.

```text
api-learning-lab/
├── apps/
│   ├── learning-ui/               React app: the portal and /learn
│   ├── demo-bff/                  Express + Apollo Server host for bff-core
│   ├── mock-gateway/              Inbound and downstream proxy roles with distinct policies
│   ├── mock-identity-provider/    Express host for identity-core
│   ├── learner-context-api/       Session Context + Learner Profile
│   ├── module-catalogue-api/
│   ├── study-progress-api/        Runs from day one; not wired into the BFF (your Phase 17 exercise)
│   └── support-request-api/       Support requests + Notification routes
├── packages/
│   ├── shared-types/              Domain and GraphQL-facing types
│   ├── validation/                Zod schemas for every transport contract
│   ├── bff-core/                  Schema, resolvers, services, API clients, mappers
│   ├── fictional-api-core/        Framework-free API handlers
│   ├── identity-core/             Token issue, validation, discovery metadata
│   ├── fixtures/                  All synthetic data, one source
│   ├── request-tracing/           Trace event model, recorder, redaction
│   ├── failure-scenarios/         The fixed list of Break the API scenarios
│   ├── logging/                   Structured JSON logger with redaction
│   └── learning-content/          Lessons, quizzes, flashcards, glossary, source manifest
├── bruno/
├── infrastructure/
│   ├── nginx/
│   ├── docker/
│   └── scripts/
├── .github/workflows/
├── docs/
├── docker-compose.yml
├── .env.example
├── .gitattributes
├── .gitignore
├── README.md
└── package.json
```

### Changes from the structure in the brief, and why

| Change | Reason |
|---|---|
| Added `bff-core`, `fictional-api-core`, `identity-core` | They are what both modes share. Without them the demo would be a second implementation that drifts. |
| `authentication` package became `identity-core` | Same content; the new name matches its role as the shared half of the identity provider. |
| Added `fixtures` | One source of synthetic data for the APIs, the demo, the tests and Bruno examples. |
| Added `failure-scenarios` | The fixed scenario list must be imported by every layer, so it cannot live inside one app. |
| Six fictional APIs run in four containers | Session Context and Learner Profile share one container; Notification routes live with Support Request. Fewer containers, less RAM, and still four separate service identities with their own audiences and scopes. Splitting Notification out is an optional advanced exercise. |
| `infrastructure/monitoring/` deferred | Prometheus and Grafana are an advanced phase, so the folder appears then. |

---

## 4. Service responsibilities

| Component | Responsibility | Boundary |
|---|---|---|
| React portal | Render portal and lessons, select an account, run typed operations | No downstream addresses or client secrets |
| Apollo Client | Choose a fetch policy, attach action metadata and the BFF access token, process all errors | Cache server data by stable IDs and clear it on account change |
| Zustand | Track selected learner, lesson state and active correlation ID | Keep credentials out of the store and persistence |
| Nginx and inbound gateway | Enforce body and rate limits, validate caller and required headers, forward only allowed headers | No business rules or downstream routes |
| GraphQL BFF | Build verified context, authorise operations and records, acquire app grants, validate and map REST results | Never send the adviser token to a downstream service |
| Downstream gateway | Match a fixed service route, check the application's grant, apply quotas and pass safe tracing headers | No browser-facing business endpoint or arbitrary destination |
| Fictional issuer | Issue local adviser or application tokens, publish discovery metadata and public keys | Signing keys remain private |
| Fictional REST APIs | Verify the application grant, validate requests, own data and state transitions | Reject credentials meant for a different API |

Generate typed GraphQL documents from the schema. Use React error boundaries for rendering failures and explicit component states for loading, empty results, partial data and transport failures. An error panel shows every affected field and one correlation ID. A feature using `errorPolicy: 'all'` must handle both data and errors.

The planned Express order is correlation context, origin and preflight policy, transport limits and authentication, JSON parsing, then Apollo execution. Handle allowed preflight requests before requiring a bearer token. Reject malformed or oversized requests before resolvers run. Put safe error handling last.

Layers inside the BFF, each with one job:

```text
GraphQL schema → Resolver → Domain service → API client → Zod validation → Mapper → Domain model → GraphQL model
```

- **Resolver:** validate input, call one service, return. No HTTP, no business rules.
- **Domain service:** business rules (for example, a closed support request cannot be escalated).
- **API client:** URLs, headers, timeouts, status-code handling. Nothing else knows HTTP exists.
- **Zod validation:** a downstream response is untrusted data until it has been parsed.
- **Mapper:** converts the transport shape to the domain shape, so a downstream rename changes one file.

---

## 5. Trust boundaries

| # | Boundary | What crosses it | Rule |
|---|---|---|---|
| 1 | Browser → Nginx | Everything the user controls: body, headers, token | Treat all of it as hostile input. Limit size and rate here. |
| 2 | Nginx → gateway | Proxied request | The gateway authenticates. Nothing behind it accepts an unauthenticated GraphQL request. |
| 3 | Gateway → BFF | Request plus an allowlist of headers | The BFF verifies the token again and does not trust identity headers added upstream. A network position is not proof of identity. |
| 4 | BFF → identity provider | Client ID and client secret | Only the server handles the client credential. No browser bundle or trace contains it. |
| 5 | BFF → downstream gateway → API | API-specific application token and permitted metadata | Each recipient checks the grant. The BFF validates the response before use. |
| 6 | Source → frontend bundle | Anything Vite includes | Public. Every `VITE_` value is readable by anyone who opens the site. |
| 7 | Working folder → public repository | Every file, commit message and line of history | Public from the first commit. Nothing real, ever. |

---

## 6. Authentication design

The adviser signs in to the portal. The portal presents a delegated access token to the BFF. The BFF separately authenticates as an application to read or update fictional services. Signing in cannot grant access to every learner record.

### Where each token goes

In this optional local exercise, both gateways are omitted from the diagram so you can focus on the recipients. The first exchange uses the test tenant. The second uses only the fictional issuer. MSAL handles the code exchange inside the first interaction.

```mermaid
sequenceDiagram
    participant SPA as React and MSAL
    participant Entra as Entra test tenant
    participant BFF as Portal BFF
    participant Lab as Fictional issuer
    participant API as Module Catalogue
    SPA->>Entra: Sign in with authorisation code and PKCE
    Entra-->>SPA: ID token and delegated BFF access token
    SPA->>BFF: Request modules with BFF access token
    BFF->>BFF: Validate identity and learner permissions
    opt Application grant absent or near expiry
        BFF->>Lab: Client credentials for catalogue access
        Lab-->>BFF: Application access token for catalogue
    end
    BFF->>API: Read modules with application token
    API-->>BFF: Synthetic module list
    BFF-->>SPA: Selected GraphQL fields
```

### Two ways to learn sign-in

| Track | Browser identity | BFF and downstream identity |
|---|---|---|
| Default exercise | Pick an invented adviser. A fictional issuer models authorisation code with PKCE, expiry, consent and interaction. Use in-memory state. | The local gateway and BFF trust the lab issuer. The BFF gets separate local application grants. Pages simulates these steps. |
| Optional MSAL exercise, local only | Use Microsoft Authentication Library (MSAL) with an independent Microsoft Entra ID test tenant, disposable test accounts and synthetic records. | The inbound gateway and BFF accept only the configured test issuer and BFF audience for callers. Map an allowed test identity to a fictional adviser. Downstream grants still come from the lab issuer. |

Select exactly one user-token verifier at startup. Missing configuration stops the optional exercise. Never fall back from a rejected live token to simulation or a development label. The default lab, CI and Pages require no Microsoft account. Only the optional exercise contacts Microsoft. Store no tenant values, directory identities, tokens or credentials in version control.

### MSAL Browser and React workshop

1. Register a public SPA and a separate BFF API in the test tenant. Configure an exact local SPA redirect URI, expose delegated API scopes and grant only the exercise permissions. Practise consent, account selection and sign-out. No browser secret is needed.
2. Initialise one `PublicClientApplication` from `@azure/msal-browser`. Supply it to `MsalProvider` from `@azure/msal-react`. Use `useMsal()` for the instance, accounts and interaction state. Use `useIsAuthenticated()` for the signed-in UI. The BFF decides access independently.
3. Practise `loginPopup()` and `loginRedirect()` with authorisation code and PKCE. Compare an in-memory popup session with a redirect exercise using MSAL-managed session storage. Clear lab state when the account changes. Let MSAL manage renewal and cache lifetime.
4. An Apollo Link calls `acquireTokenSilent()` with the selected account and BFF scopes. Send the returned access token only to the BFF. Treat it as opaque. The ID token describes sign-in and stays out of API headers.
5. If MSAL raises `InteractionRequiredAuthError`, stop the operation and offer one user-initiated popup or redirect. Prevent parallel prompts. Report other failures safely. Never send an unauthenticated business request or silently replay a write after sign-in.

### What the API verifies

Use an established token-validation library with a configured issuer and its discovery document. Select a public key by `kid` from the trusted JWKS, support rotation and reject invalid signatures, issuers, audiences, expiry or not-before times. Restrict the optional exercise to its test tenant. The inbound gateway and BFF each verify the caller. Reject invalid credentials before GraphQL with HTTP 401.

Check delegated scopes for each operation and the adviser's access to the requested learner. Deny unknown identities and unassigned records. A policy rejection before execution can return HTTP 403. A resolver denial can produce a GraphQL `FORBIDDEN` error alongside permitted data. Test both outcomes.

### Application identity and retries

The BFF requests a client credentials grant from the fictional issuer for one API audience and permission. The four APIs have independent audiences. The lab models permissions such as `support-request.read` and `support-request.write`. Compare this with Entra application permissions expressed as app roles and a resource's `/.default` request. A delegated `scp` claim has a different purpose. On-Behalf-Of (OBO) is a comparison exercise for cases where a downstream service must enforce user rights.

- Cache grants by audience and permission. Renew before expiry and share one pending acquisition among concurrent callers. Keep the cache isolated per issuer and BFF identity.
- Bound every outbound operation. The current REST transport uses a three-second timeout. Document the total deadline for retries, grant acquisition and discovery separately.
- For a downstream 401, invalidate the rejected grant and reacquire once for an eligible read within its deadline. Stop on another rejection. A downstream authentication failure must not trigger an adviser login loop. Do not retry a 403.
- Never automatically replay a mutation. For an explicit retry of the same create operation, reuse its key. Reject a changed payload with that key. For a quota response, surface `Retry-After` when available.
- Keep fictional signing keys ephemeral. A BFF secret belongs only in a server-side environment or secret store. The local development-token route is restricted to simulation with learning controls enabled. Saved Bruno requests use placeholders or public simulation labels.

### Public references for the optional workshop

[MSAL React setup](https://learn.microsoft.com/en-us/entra/msal/javascript/react/getting-started) · [Browser token acquisition](https://learn.microsoft.com/en-us/entra/msal/javascript/browser/acquire-token) · [Cache choices](https://learn.microsoft.com/en-us/entra/msal/javascript/browser/caching) · [Authorisation code and PKCE](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-auth-code-flow) · [Claims validation](https://learn.microsoft.com/en-us/entra/identity-platform/claims-validation) · [Client credentials](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-client-creds-grant-flow)

### 401, 403 and the X-Channel header

`X-Channel` is a fictional business header. More than one layer inspects it, each with a different rule and a different response. Exactly which layer does what is **deliberately left out of this document**, because working it out from evidence is the 403 debugging lab.

---

## 7. Request-tracing design

### Identifiers

| Identifier | Created by | Lifetime | Purpose |
|---|---|---|---|
| `correlationId` | The browser, once per user action | The whole journey, all hops | Ties every log line and trace event for one action together |
| `requestId` | Each hop, for the request it receives | One hop | Identifies one specific HTTP request |
| `traceId` | Equal to `correlationId` in this lab | The whole journey | Key the learning UI uses to fetch a trace. Real systems use the W3C `traceparent` header; Phase 6 explains the difference. |

### Following one failed action

The client generates `X-Correlation-ID` once for a user action. Preserve it across the BFF, downstream gateway, REST handler and responses. Assign a fresh `X-Request-ID` per hop and record the attempt number on retries. Restrict IDs to a bounded safe format. The normal entry point generates a replacement if necessary. The missing-header lesson deliberately requires a valid ID and returns a safe 400 with a fresh diagnostic reference.

Return the correlation ID in the response header and in each GraphQL error's `extensions`. Include it in redacted structured logs and display a copyable reference in the portal. For actions blocked in the browser, show the local reference and explain why no server log exists. A correlation ID grants no access to a trace. Authorise the reader against the synthetic session.

### Trace event

```text
traceId, requestId, correlationId, timestamp, durationMs,
stage (1 to 22), eventType, service, operation,
safeInput, safeOutput, safeHeaders,
status, statusCode, errorCode,
sourceFile, sourceSymbol, explanation,
simulated (true for each simulated step, including local identity simulations)
```

### How events are published and read

**Local Phase 6 implementation**

1. The portal assigns each GraphQL operation a UUID. A mutation and a follow-up query have separate entries. The browser records stages 1–3 and 21 in Apollo Link, then records stage 22 after React commits an activity update. A module detail cache hit has only local evidence.
2. The BFF, optional downstream gateway and REST listeners exchange real HTTP requests in one Node process. They share a [bounded collector](../packages/request-tracing/src/store.ts). The next listener can join an outstanding hop once by matching both IDs. There is no trace write route.
3. The collector stores at most 100 traces for five minutes each and 96 events per trace. It prunes expired entries on access and marks truncated traces. The [event builder](../packages/request-tracing/src/event.ts) restricts dynamic values to UUIDs, fixed vocabulary, route templates and bounded numbers.
4. Vite proxies `GET /learning/traces/{traceId}` to the BFF. Reading requires the same recognised demo role and ephemeral `X-Lab-Session` UUID used for the operation. This header stays in memory and never enters trace events or downstream calls. Reloading or switching accounts rotates it. The response uses `Cache-Control: no-store`.
5. The portal merges browser and server events by ID. Stage 4 represents the local Express entry. Stage 5 records the recognised label. Rejected anonymous requests leave no readable server trace. The local exercise uses simulated identity and the optional downstream proxy.

**Planned container deployment**

The collector will live in the BFF container with internal publishing only. Nginx and the inbound gateway will route reads. The gateway will record the edge observation from Nginx timing and request headers and label its source.

### Redaction

- **Headers use an allowlist.** Only named safe headers are recorded. `Authorization` is always recorded as `Bearer [REDACTED]`. Cookies are never recorded.
- **Bodies are omitted.** The local recorder projects counts, outcomes and known error codes. It excludes free text, raw arguments, operation aliases and arbitrary headers.
- **Token inspection** uses synthetic claim summaries only. In the optional MSAL exercise record only the outcome and timing. Exclude account details, token material, raw claims, consent responses and authorisation codes. Use synthetic JWTs for offline inspection.
- **Tests enforce it.** A test feeds the recorder a real-looking token and fails if any part of it comes out the other side.

### The five things that are easy to confuse

| | Answers | Audience | In this lab |
|---|---|---|---|
| Application logs | What did this service do? | Engineers | Structured JSON to stdout |
| Metrics | How much, how fast, how often? | Dashboards, alerts | `/metrics`, internal only |
| Distributed traces | Where did time go across services? | Engineers | Explained, not implemented |
| Audit logs | Who did what, for accountability? | Security, compliance | Explained, not implemented |
| Learning trace events | What happened at each layer, and why does that layer exist? | Learner | Available locally, teaching only |

---

## 8. Demo-mode design

### What runs in each mode

| Part | Optional Node host | Browser edition |
|---|---|---|
| React, Apollo Client, cache | Shared | Shared |
| GraphQL parsing and validation | Apollo Server | GraphQL.js on the same schema |
| Resolvers, services, mappers, Zod | Shared | Shared |
| REST handlers and fixtures | Behind Express | Called in memory |
| Portal identity | Demo labels | Demo labels |
| PKCE and MSAL exercises | Isolated browser workshop | Same workshop |
| Transport | Loopback HTTP, optional downstream gateway | In-memory fetch adapter |
| Deployment, logs, metrics | Operations exercise | Same simulation |

Both modes run [contract tests](../apps/learning-ui/test/browser.test.tsx) against fictional records. Shared packages have a lint rule against importing Node modules or accessing browser globals. The browser page runs without a Service Worker or server rewrites. See [static hosting and verification](browser-edition.md).

## 9. Learning Lab layout

The Node lab uses the paths below. The file edition adds a `#` before the path, for example `index.html#/learn/identity`.

| Route | Section |
|---|---|
| `/learn`, `/learn/lesson/{id}` | Dashboard and six guided experiments |
| `/learn/workshops` | All 18 phases with separate self-assessment |
| `/portal`, `/learn/trace`, `/learn/inspector` | Fictional portal and activity dialog |
| `/learn/architecture`, `/learn/code` | Architecture explorer and IDE walkthrough |
| `/learn/playground`, `/learn/http` | GraphQL editor and HTTP comparison |
| `/learn/identity` | PKCE, policy, grants and MSAL rehearsal |
| `/learn/debug`, `/learn/faults`, `/learn/tests` | Debugging, deterministic faults and API test bench |
| `/learn/ops` | Operations and release review |
| `/learn/practice`, `/learn/glossary`, `/learn/guide` | Revision, definitions and printable sheets |
| `/learn/final` | Capstone and final assessment |

- **Progress** is stored in the browser's `localStorage` under the versioned key `api-learning-lab.progress.v1`. Course scores and review times stay local. Experiment requests stay in the tab or go to the local Node lab, depending on the mode. Queries, replies and demo headers are excluded from saved progress.
- **The code explorer has no file-reading endpoint.** A manifest lists the teaching files by exact path; a build step embeds only those. `.env` files, logs and Git metadata cannot be listed.

---

## 10. Security boundaries

**Target Compose network**

- One published port, bound to `127.0.0.1`.
- The fictional issuer’s administrative routes, `/metrics`, the trace collector’s write endpoint and the REST listeners are private to the Docker network.
- Containers run as a non-root user with memory limits.

**Break the API**

- Use simulated identities and synthetic services for failures. Disable fault injection during live sign-in. A scenario is an identifier from a fixed list in `failure-scenarios`. The UI sends the identifier; each layer looks up its own fixed behaviour for it.
- No scenario accepts a URL, a file path, a command, a script or a duration. Delays are constants.
- An unknown identifier is rejected. The whole mechanism is off unless learning controls are enabled in the Compose file.
- Scenarios apply to the single request that carries them. There is no global "broken" switch to forget about.

**Input and output**

- Body-size limit and rate limit at Nginx. GraphQL depth limit at the BFF.
- CORS is an allowlist of one origin.
- Errors returned to the browser follow one safe shape: `code`, `message`, `category`, `service`, `requestId`, `correlationId`, `retryable`, `safeDetails`. No stack traces, no raw downstream bodies.
- Unsafe mutations are never retried automatically. `createSupportRequest` requires an `idempotencyKey` argument. The BFF sends its value in the REST `Idempotency-Key` header.

**Repository and pipeline**

- `.gitignore` excludes `.env`; `.env.example` holds placeholders only.
- Verify secret scanning and push protection where available. Document a pre-commit scan.
- Workflows declare the minimum permissions and pin third-party actions to a commit.
- Verify main branch protection and required checks during Phase 16.

**Taught but not implemented** (they only matter on a real server): firewalls, SSH hardening, log rotation, backups, certificate renewal.

---

## 11. Implementation roadmap

The [18-phase learning roadmap](learning-roadmap.md) defines the build sequence, practice tasks and evidence for each phase. Use the [implementation checklist](implementation-checklist.md) to track what has actually run. First follow a request through the current BFF. Then add the portal, tracing, identity and controlled failures. Keep the Study Progress integration for Phase 17.

---

## 12. Initial learning checklist

Use these questions to check understanding after the corresponding exercise.

- [ ] Why does the portal use GraphQL for business calls even though Bruno can reach the local REST hosts?
- [ ] When should the MSAL exercise pause before sending a GraphQL request?
- [ ] Which gateway rejected the request, and what evidence tells you?
- [ ] Why can an adviser have a valid scope and still lack permission for one learner?
- [ ] How do you distinguish a cached Apollo result from a cached BFF application token?
- [ ] What is the difference between the user's access token and the BFF's application token? Who is each one issued to, and who is it meant for?
- [ ] Why can a client secret not live in a React application, whatever the build tool?
- [ ] Why does the BFF verify the user token again when the gateway already did?
- [ ] A GraphQL response arrives with HTTP 200 and an `errors` array. Did the request succeed?
- [ ] What is the difference between a request ID and a correlation ID?
- [ ] Why validate a downstream response at runtime when TypeScript already has a type for it?
- [ ] Why is retrying a failed `createSupportRequest` dangerous, and what makes it safe?
- [ ] On GitHub Pages, why does refreshing `/learn` fail without extra work?
- [ ] In demo mode, which parts of a trace really happened?

---

## Original decisions retained from 1 December 2026

1. **Repository name `api-learning-lab`.**
2. **Four API containers instead of six.**
3. **Authorisation code with PKCE for sign-in** and a local simulation endpoint for Bruno.
4. **Study Progress left unintegrated** as your exercise, with the reference solution on a separate branch.
