# Study Support Portal architecture · v2

**Design revision of 21 December 2026.** This document describes the target lab. The [implementation checklist](implementation-checklist.md) records verified behaviour. The [learning roadmap](learning-roadmap.md) pairs each build phase with an exercise.

All advisers, learners, organisations, services and records are invented. Public technology names refer to the tools being taught. Use synthetic data throughout.

**Runnable today.** `npm run dev` opens the [personal course](start-here.md) at the root and starts the React sandbox, the GraphQL backend-for-frontend (BFF) and four REST listeners on loopback. Bruno can call them directly. The BFF uses local labels and calls three services directly or through the optional downstream gateway. [Try the first query](first-graphql-request.md). Open **API activity** to [trace a request](trace-a-request.md). The inbound gateway, signed tokens and MSAL integration are planned. Study Progress stays REST-only until the learner's Phase 17 exercise.

## 0. Local environment assumptions

These are planning assumptions for the full local lab. The current API exercises only require the tools in the [README](../README.md).

| Question | Assumed answer | If it is wrong |
|---|---|---|
| Repository name | `api-learning-lab` | Change one value (`LAB_BASE_PATH`); the Pages address and the Vite `base` follow from it |
| Windows version | Windows 11, current build | Windows 10 22H2 also works with Docker Desktop on WSL2 |
| Docker Desktop | Installed, WSL2 backend | Phase 14 adds the install and WSL2 steps |
| Node.js and Git | Node version in `.nvmrc` and Git for Windows | Use the CI version for repeatable checks |
| RAM | 16 GB | The lab is budgeted to stay under about 1.5 GB in total, so 8 GB is workable |
| GitHub username | Unknown, written as `<your-username>` | Never needed in code; it only appears in the Pages address |

---

## 1. One codebase, two modes

The portal has one business endpoint, `POST /graphql`. Only the BFF initiates downstream business requests. The learning tools can call isolated fixtures directly for comparison. A shared TypeScript core runs the schema, resolvers, services, contracts, mappers and fictional handlers. Hosts supply HTTP, clocks, IDs, token acquisition, verification and trace publishing. React, MSAL, Express and browser storage stay outside the shared packages.

### Full local lab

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

### GitHub Pages demo

```mermaid
flowchart TD
    UI["Portal with simulated sign-in"] --> Worker["Service worker"]
    Worker --> Ingress["Simulated inbound gateway"]
    Ingress --> Core["Shared GraphQL resolvers and services"]
    Core --> Outbound["Simulated downstream gateway"]
    Outbound --> APIs["Shared REST handlers and fixtures"]
    Worker --> Identity["Fictional session issuer"]
```

The browser executes the shared logic and labels simulated hops in the timeline. The Pages build excludes the live identity adapter and requires no tenant, client secret or external login. The mode banner identifies both the host and the identity exercise.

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

### What is real and what is simulated

| Part | Full local lab | GitHub Pages demo |
|---|---|---|
| React, Apollo Client, cache | Real | Real |
| GraphQL parsing and validation | Real (Apollo Server) | Real (same schema, executed in the service worker) |
| Resolvers, services, mappers, Zod | Real | Real, same files |
| Fictional API handlers and fixtures | Real, behind Express | Real, called in-process |
| Token issue and validation | Local signed tokens with optional MSAL user sign-in | Fictional issuer with a throwaway browser key |
| Nginx, both gateways, Express, network hops | Real | Simulated, flagged on every event |
| Client secret | Real server-side value | Absent. The lab explains why it cannot exist here. |
| Logs, metrics, Bruno | Real | Shown as examples and instructions only |

### How the two modes stay in step

1. **Shared code, not parallel code.** There is one resolver per operation, one schema, one set of Zod schemas and one fixture set. The demo has no copies to fall out of date.
2. **A contract test suite.** Run the same synthetic operations and failures against both hosts using simulated sign-in. The live MSAL workshop has a separate local check. The test fails if the GraphQL results differ, or if the non-simulated trace stages differ in order or status.
3. **A lint rule.** The shared packages may not import Node.js modules or browser globals. A violation fails the build.
4. **One pipeline.** The workflow that publishes Pages runs the contract tests first.

### GitHub Pages details

- **Sub-path.** The site lives at `https://<your-username>.github.io/api-learning-lab/`, not at the root. The Vite `base`, the router's base name and the service worker's scope all come from one setting. If the app assumed the root, the page would load and every script and stylesheet request would return 404.
- **Refreshing `/learn`.** Pages has no server-side routing, so a refresh on a client-side route asks for a file that does not exist. The build copies `index.html` to `404.html`, which Pages serves for unknown paths, and the router takes over. The trade-off, taught in Phase 15: that first response carries a 404 status. The alternative is hash-based routing.
- **Mode switch.** `VITE_LAB_MODE=demo` or `local`, set at build time, visible to anyone, and used as the worked example of public configuration.
- **No secrets.** The workflow needs none that you create. A build step scans the output for anything secret-shaped and fails if it finds it.

---

## 9. Learning Lab layout

The dashboard is the default entry at `/` and `/learn`. The [setup guide](start-here.md) lists the working paths. `/learn/lesson/{id}` offers guided requests and statically imported source excerpts. The editable playground is at `/learn/playground`. Practice links to `/learn/tests`, `/learn/http` and `/learn/debug`. `/learn/glossary` supplies searchable definitions and `/learn/guide` provides printable instructions.

The two areas below and the route table describe the wider target design. Some tools currently share a page. Deployment and live identity sections remain planned.

- **`/portal`** — the Study Support Portal, the thing being studied. The API activity dialog shows recent actions and the trace for the selected operation.
- **`/learn`** — the teaching area.

| Route | Section | What you do there |
|---|---|---|
| `/learn` | Dashboard | See progress, weakest topics and the next suggested step |
| `/learn/architecture` | Architecture explorer | Click any component for its twelve questions and its source |
| `/learn/trace` | Request visualiser | Run an operation and step through the 22-stage timeline |
| `/learn/inspector` | Request inspector | Expand each HTTP exchange; see HTTP status, GraphQL errors and domain errors separately |
| `/learn/code` | Code and file explorer | Read annotated source; jump from a trace stage to the line responsible |
| `/learn/graphql` | GraphQL lab | Edit operations and variables against the real schema |
| `/learn/auth` | Authentication lab | Compare delegated access and app permissions, inspect synthetic tokens and diagnose audience failures |
| `/learn/auth/msal` | MSAL workshop | Practise account selection, silent renewal, consent and interaction recovery. Live sign-in is local only |
| `/learn/gateways` | Gateway explorer | Compare inbound and downstream decisions on the same trace, including a quota response |
| `/learn/break` | Break the API | Pick a scenario, predict the outcome, run it, compare |
| `/learn/debugging` | Debugging lab | The 403 exercise and the debugging method |
| `/learn/errors` | Error lab | Each error category with a live example |
| `/learn/security` | Security lab | Judge whether a proposed change is safe, then see why |
| `/learn/bruno` | Bruno lab | Guided and partially configured requests |
| `/learn/exercises` | Implementation exercises | The Study Progress integration and smaller tasks |
| `/learn/quiz`, `/learn/flashcards` | Quizzes and flashcards | Weighted toward weak topics; missed items return on a spaced schedule |
| `/learn/glossary` | Glossary | Every term, linked to where it appears in the code |

- **Progress** is stored in the browser's `localStorage` under the versioned key `api-learning-lab.progress.v1`. Course scores and review times stay local. Experiment requests go to the local lab. Queries, replies and demo headers are excluded from saved progress.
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
