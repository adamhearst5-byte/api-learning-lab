# API Learning Lab — Phase 1: Architecture and Learning Design

Status: approved on 1 December 2026.

Everything here is fictional. No organisation, API, header, URL or identifier in this document is taken from a real system.

---

## 0. Phase 0 decisions (made without you)

You asked not to be involved in Phase 0, so these are assumptions. Only the first one changes the design if it is wrong, and it is a single configuration value.

| Question | Assumed answer | If it is wrong |
|---|---|---|
| Repository name | `api-learning-lab` | Change one value (`LAB_BASE_PATH`); the Pages address and the Vite `base` follow from it |
| Windows version | Windows 11, current build | Windows 10 22H2 also works with Docker Desktop on WSL2 |
| Docker Desktop | Installed, WSL2 backend | Phase 14 adds the install and WSL2 steps |
| Node.js and Git | A current Node LTS and Git for Windows | Exact versions are pinned in Phase 2 against the official release pages |
| RAM | 16 GB | The lab is budgeted to stay under about 1.5 GB in total, so 8 GB is workable |
| GitHub username | Unknown, written as `<your-username>` | Never needed in code; it only appears in the Pages address |

---

## 1. One codebase, two modes

The central design decision: **the code that matters for learning is written once and hosted twice.**

Resolvers, domain services, downstream API clients, Zod validation, mappers, the fictional API handlers, the token logic and the fixtures are written as plain TypeScript with no dependency on Node.js or the browser. Anything environment-specific (HTTP transport, clock, ID generation, key storage, trace publishing) is passed in.

- **Mode 1, full local lab.** Express, Apollo Server and Docker containers host that code. Every hop is a real network request.
- **Mode 2, GitHub Pages demo.** A service worker in the browser hosts the same code. Resolvers, services, validation and mappers really execute; only the network hops between them are simulated.

This is what keeps the demo honest. It does not replay recorded traces that could go stale. It runs the real logic and only fakes the wires.

### Mode 1: full local lab

```mermaid
flowchart TB
    subgraph PC["Your Windows computer"]
        Browser["Browser<br/>React + Apollo Client"]
        Bruno["Bruno"]
        subgraph Docker["Docker Compose"]
            subgraph Edge["edge network"]
                Nginx["Nginx<br/>127.0.0.1:8080<br/>serves the UI, proxies the rest"]
            end
            subgraph Backend["backend network (no published ports)"]
                Gateway["mock-gateway<br/>token and header checks"]
                BFF["demo-bff<br/>Express + Apollo Server"]
                IdP["mock-identity-provider<br/>OIDC + client credentials"]
                Ctx["learner-context-api"]
                Mod["module-catalogue-api"]
                Prog["study-progress-api"]
                Sup["support-request-api<br/>+ notification routes"]
            end
        end
    end
    Browser -->|HTTP| Nginx
    Bruno -->|HTTP| Nginx
    Nginx -->|/graphql, /learning| Gateway
    Nginx -->|/identity public endpoints| IdP
    Gateway --> BFF
    Gateway -.->|fetch signing keys| IdP
    BFF -->|client credentials| IdP
    BFF --> Ctx
    BFF --> Mod
    BFF --> Prog
    BFF --> Sup
```

Nginx is the only container with a published port, and it is bound to `127.0.0.1`. The gateway and the identity provider are attached to both networks, so Nginx can reach them. The BFF and the fictional APIs are on the backend network only, so Nginx cannot reach them at all; the only way in is through the gateway.

### Mode 2: GitHub Pages demo

```mermaid
flowchart TB
    subgraph Pages["GitHub Pages (static files only)"]
        Files["index.html, JS bundle,<br/>service worker, 404.html"]
    end
    subgraph Tab["Your browser tab"]
        UI["React + Apollo Client<br/>(identical to Mode 1)"]
        SW["Service worker<br/>intercepts /graphql and /identity"]
        subgraph Shared["Shared code, really executed"]
            Core["bff-core<br/>schema, resolvers, services,<br/>API clients, Zod, mappers"]
            Apis["fictional-api-core<br/>API handlers + fixtures"]
            Idc["identity-core<br/>token issue and validation"]
        end
        Sim["Simulated hops<br/>Nginx, gateway, Express, network<br/>every event flagged simulated"]
    end
    Files -->|loaded once| UI
    UI -->|fetch| SW
    SW --> Sim
    Sim --> Core
    Core -->|in-process call, no network| Apis
    Core --> Idc
```

A banner at the top of every page states the active mode. In demo mode each simulated trace stage carries a visible "simulated" tag.

---

## 2. Request sequence

`GetStudyModules` in Mode 1, with the token cache empty. The numbers match the 22 trace stages in the brief.

```mermaid
sequenceDiagram
    autonumber
    actor Adviser
    participant UI as React + Apollo Client
    participant NX as Nginx
    participant GW as mock-gateway
    participant BFF as demo-bff (Express + Apollo)
    participant IDP as mock-identity-provider
    participant API as module-catalogue-api

    Adviser->>UI: Opens the modules tab
    UI->>UI: Builds GetStudyModules, adds X-Correlation-ID
    UI->>NX: POST /graphql (user token, X-Channel)
    NX->>GW: Proxies, enforces size and rate limits
    GW->>GW: Validates user token and required headers
    GW->>BFF: Forwards allowlisted headers, new X-Request-ID
    BFF->>BFF: Parses, validates, picks the resolver
    BFF->>BFF: Resolver validates input, calls the domain service
    BFF->>IDP: POST /token (client credentials, scope)
    IDP-->>BFF: Application token (cached by the BFF)
    BFF->>API: GET /learners/learner-001/modules (application token)
    API->>API: Validates token audience, scope and request
    API-->>BFF: 200 JSON (transport model)
    BFF->>BFF: Zod validates, mapper builds the domain model
    BFF-->>GW: 200 GraphQL result
    GW-->>NX: 200
    NX-->>UI: 200
    UI->>UI: Apollo updates the cache, React renders
```

In Mode 2 the messages between UI and BFF, and between BFF and the API, become in-process calls inside the service worker. The self-calls (parsing, validating, mapping) are unchanged.

---

## 3. Monorepo structure

```text
api-learning-lab/
├── apps/
│   ├── learning-ui/               React app: the portal and /learn
│   ├── demo-bff/                  Express + Apollo Server host for bff-core
│   ├── mock-gateway/              Express proxy: token and header checks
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

| Service | Does | Knows | Must not know |
|---|---|---|---|
| **learning-ui** | Renders the portal and `/learn`; sends GraphQL; records browser-side trace stages | The user token (in memory only), public configuration | Any client secret, any downstream URL, anything about REST contracts |
| **Nginx** | Serves the built UI; proxies `/graphql`, `/learning`, `/identity`; body-size limit, rate limit, security headers | Routes | Tokens' contents, business rules |
| **mock-gateway** | Validates the user token (signature, issuer, audience, expiry); checks required headers; forwards an allowlist of headers; assigns `X-Request-ID` | The identity provider's public keys, the header rules | Business rules, downstream APIs, client secrets |
| **demo-bff** | Hosts GraphQL; re-verifies the user token; authorises each operation by scope; calls downstream APIs with application tokens; maps and validates responses | Its own client ID and secret, downstream base URLs, the schema | Other services' secrets; how the UI renders |
| **mock-identity-provider** | Signs user tokens (authorisation code with PKCE); issues application tokens (client credentials); publishes discovery metadata and signing keys | Signing keys, registered clients, synthetic advisers | Business data |
| **Fictional REST APIs** | Validate the application token's audience and scope; validate the request; return synthetic data | Their own audience, scopes and fixtures | The user token, the BFF's secret, each other's data |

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
| 4 | BFF → identity provider | Client ID and client secret | The secret exists only in the BFF's server-side environment. |
| 5 | BFF → downstream API | Application token, safe tracing headers | The user token is never forwarded. The response is validated before use. |
| 6 | Source → frontend bundle | Anything Vite includes | Public. Every `VITE_` value is readable by anyone who opens the site. |
| 7 | Working folder → public repository | Every file, commit message and line of history | Public from the first commit. Nothing real, ever. |

---

## 6. Authentication design

### Hop A: adviser → gateway → BFF

- **Flow:** authorisation code with PKCE, the standard flow for a browser application. The identity provider's sign-in page offers a list of synthetic advisers to pick from. There are no passwords anywhere in the lab.
- **User access token:** short-lived signed JWT, audience `learning-bff`, issuer `http://localhost:8080/identity`, scopes such as `portal.read` and `portal.write`.
- **Storage:** in memory only. Not `localStorage`, so the lab can teach why.
- **Silent renewal:** simplified and labelled as simplified. Phase 7 explains what a production identity provider does instead.
- **Validation happens twice:** the gateway rejects missing, expired, wrongly signed or wrong-audience tokens (401). The BFF checks the scope each operation needs (403 concept, surfaced as a GraphQL error).
- **Discovery:** `/.well-known/openid-configuration` and a JSON Web Key Set endpoint, both real, so you can inspect them in Bruno.

### Hop B: BFF → identity provider → downstream API

- **Flow:** OAuth 2.0 client credentials. The BFF authenticates as itself.
- **One audience per API:** `learner-context-api`, `module-catalogue-api`, `study-progress-api`, `support-request-api`. A token for one is rejected by the others.
- **Scopes:** read and write are separate (`support-request.read`, `support-request.write`).
- **Token cache:** keyed by audience and scope; refreshed shortly before expiry; concurrent requests share one in-flight token request, so a burst of traffic does not cause a burst of token requests.
- **The user token and the application token never mix.** The request inspector shows them side by side as redacted summaries.

### Keys and secrets

- **Signing keys are generated when the identity provider starts** and held in memory. No key file exists, so there is nothing key-shaped in a public repository.
- **Client secrets come from `.env`.** `.env.example` holds obvious placeholders such as `local-dev-only-not-a-real-secret`.
- **Demo mode:** the browser generates a throwaway signing key per session. The lab uses this to make a point: a key in a browser protects nothing, which is why the demo is labelled a simulation.
- **For Bruno:** a development-token endpoint issues a user token for a chosen synthetic adviser, so you are not forced through a browser redirect to make a request. It exists only when learning controls are enabled.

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

### Trace event

```text
traceId, requestId, correlationId, timestamp, durationMs,
stage (1 to 22), eventType, service, operation,
safeInput, safeOutput, safeHeaders,
status, statusCode, errorCode,
sourceFile, sourceSymbol, explanation,
simulated (true only in demo mode, for hops that did not really happen)
```

### How events are published and read

1. Each service builds events through one function in `request-tracing`. That function is the only way to create an event, and it redacts as it builds.
2. Services send events to a collector over the backend network. The collector's write endpoint is not routed by Nginx, so the browser cannot post fake events.
3. The collector keeps a bounded in-memory buffer: a fixed number of traces, a fixed size per event, and a short expiry. It cannot grow without limit.
4. The UI reads `GET /learning/traces/{traceId}` through Nginx and the gateway.
5. Browser stages (1 to 3, 21 and 22) are recorded by an Apollo Link in the UI and merged with the server stages by `traceId`.

Simplifications, each labelled in the lab:

- **The collector lives in the BFF container.** A real system would run a separate OpenTelemetry collector.
- **Nginx cannot publish events.** It stamps the request with a start time and its own request ID; the gateway publishes the Nginx stage on its behalf and says so.

### Redaction

- **Headers use an allowlist.** Only named safe headers are recorded. `Authorization` is always recorded as `Bearer [REDACTED]`. Cookies are never recorded.
- **Bodies are size-capped** and passed through a field-name denylist (`token`, `secret`, `password`, `client_secret`, and similar).
- **Tokens appear only as summaries:** issuer, audience, scope, expiry.
- **Tests enforce it.** A test feeds the recorder a real-looking token and fails if any part of it comes out the other side.

### The five things that are easy to confuse

| | Answers | Audience | In this lab |
|---|---|---|---|
| Application logs | What did this service do? | Engineers | Structured JSON to stdout |
| Metrics | How much, how fast, how often? | Dashboards, alerts | `/metrics`, internal only |
| Distributed traces | Where did time go across services? | Engineers | Explained, not implemented |
| Audit logs | Who did what, for accountability? | Security, compliance | Explained, not implemented |
| Learning trace events | What happened at each layer, and why does that layer exist? | You | Implemented; teaching only, never a production pattern |

---

## 8. Demo-mode design

### What is real and what is simulated

| Part | Mode 1 | Mode 2 |
|---|---|---|
| React, Apollo Client, cache | Real | Real |
| GraphQL parsing and validation | Real (Apollo Server) | Real (same schema, executed in the service worker) |
| Resolvers, services, mappers, Zod | Real | Real, same files |
| Fictional API handlers and fixtures | Real, behind Express | Real, called in-process |
| Token issue and validation | Real | Real logic, throwaway browser key |
| Nginx, gateway, Express, network hops | Real | Simulated, flagged on every event |
| Client secret | Real server-side value | Absent. The lab explains why it cannot exist here. |
| Logs, metrics, Bruno | Real | Shown as examples and instructions only |

### How the two modes stay in step

1. **Shared code, not parallel code.** There is one resolver per operation, one schema, one set of Zod schemas and one fixture set. The demo has no copies to fall out of date.
2. **A contract test suite.** The same list of operations and failure scenarios runs against both hosts. The test fails if the GraphQL results differ, or if the non-simulated trace stages differ in order or status.
3. **A lint rule.** The shared packages may not import Node.js modules or browser globals. A violation fails the build.
4. **One pipeline.** The workflow that publishes Pages runs the contract tests first.

### GitHub Pages details

- **Sub-path.** The site lives at `https://<your-username>.github.io/api-learning-lab/`, not at the root. The Vite `base`, the router's base name and the service worker's scope all come from one setting. If the app assumed the root, the page would load and every script and stylesheet request would return 404.
- **Refreshing `/learn`.** Pages has no server-side routing, so a refresh on a client-side route asks for a file that does not exist. The build copies `index.html` to `404.html`, which Pages serves for unknown paths, and the router takes over. The trade-off, taught in Phase 15: that first response carries a 404 status. The alternative is hash-based routing.
- **Mode switch.** `VITE_LAB_MODE=demo` or `local`, set at build time, visible to anyone, and used as the worked example of public configuration.
- **No secrets.** The workflow needs none that you create. A build step scans the output for anything secret-shaped and fails if it finds it.

---

## 9. Learning Lab layout

Two areas share one application and one navigation bar.

- **`/portal`** — the Study Support Portal, the thing being studied. A collapsible drawer shows the live trace for the last action.
- **`/learn`** — the teaching area.

| Route | Section | What you do there |
|---|---|---|
| `/learn` | Dashboard | See progress, weakest topics and the next suggested step |
| `/learn/architecture` | Architecture explorer | Click any component for its twelve questions and its source |
| `/learn/trace` | Request visualiser | Run an operation and step through the 22-stage timeline |
| `/learn/inspector` | Request inspector | Expand each HTTP exchange; see HTTP status, GraphQL errors and domain errors separately |
| `/learn/code` | Code and file explorer | Read annotated source; jump from a trace stage to the line responsible |
| `/learn/graphql` | GraphQL lab | Edit operations and variables against the real schema |
| `/learn/auth` | Authentication lab | Sign in, inspect token summaries, expire a token, remove a scope, use the wrong audience |
| `/learn/break` | Break the API | Pick a scenario, predict the outcome, run it, compare |
| `/learn/debugging` | Debugging lab | The 403 exercise and the debugging method |
| `/learn/errors` | Error lab | Each error category with a live example |
| `/learn/security` | Security lab | Judge whether a proposed change is safe, then see why |
| `/learn/bruno` | Bruno lab | Guided and partially configured requests |
| `/learn/exercises` | Implementation exercises | The Study Progress integration and smaller tasks |
| `/learn/quiz`, `/learn/flashcards` | Quizzes and flashcards | Weighted toward weak topics; missed items return on a spaced schedule |
| `/learn/glossary` | Glossary | Every term, linked to where it appears in the code |

- **Progress** is stored in the browser's `localStorage` under a versioned key. Nothing is sent anywhere.
- **The code explorer has no file-reading endpoint.** A manifest lists the teaching files by exact path; a build step embeds only those. `.env` files, logs and Git metadata cannot be listed.

---

## 10. Security boundaries

**Network**

- One published port, bound to `127.0.0.1`.
- The identity provider's administrative routes, `/metrics`, the trace collector's write endpoint and every API are unreachable from outside the Docker network.
- Containers run as a non-root user with memory limits.

**Break the API**

- A scenario is an identifier from a fixed list in `failure-scenarios`. The UI sends the identifier; each layer looks up its own fixed behaviour for it.
- No scenario accepts a URL, a file path, a command, a script or a duration. Delays are constants.
- An unknown identifier is rejected. The whole mechanism is off unless learning controls are enabled in the Compose file.
- Scenarios apply to the single request that carries them. There is no global "broken" switch to forget about.

**Input and output**

- Body-size limit and rate limit at Nginx. GraphQL depth limit at the BFF.
- CORS is an allowlist of one origin.
- Errors returned to the browser follow one safe shape: `code`, `message`, `category`, `service`, `requestId`, `correlationId`, `retryable`, `safeDetails`. No stack traces, no raw downstream bodies.
- Unsafe mutations are never retried automatically. `createSupportRequest` requires an `Idempotency-Key`.

**Repository and pipeline**

- `.gitignore` excludes `.env`; `.env.example` holds placeholders only.
- Secret scanning and push protection are switched on; a pre-commit scan is documented.
- Workflows declare the minimum permissions and pin third-party actions to a commit.
- The main branch is protected and requires the checks to pass.

**Taught but not implemented** (they only matter on a real server): firewalls, SSH hardening, log rotation, backups, certificate renewal.

---

## 11. Implementation roadmap

Because you are not taking part in the build, the "tasks for you" in each phase move into the lab as exercises you do afterwards. One thing is deliberately left unbuilt for you: the Study Progress integration.

| Phase | Delivers | Checked by |
|---|---|---|
| 2 | Workspaces, strict TypeScript, linting, formatting, test runner, `.gitattributes` | Lint, type-check and an empty test run pass |
| 3 | `fixtures`, `validation`, `fictional-api-core`, the four API apps | Handler tests; requests with Bruno |
| 4 | `bff-core`, `demo-bff`, token service with cache | Resolver, service, mapper and client tests |
| 5 | Portal screens, Apollo Client, loading, empty and error states | Component tests |
| 6 | `request-tracing`, collector, timeline, inspector | Redaction tests; a full 22-stage trace on screen |
| 7 | `identity-core`, identity provider, gateway checks, authentication lab | Token tests for expiry, audience and scope |
| 8 | `failure-scenarios`, error model, Break the API | One test per scenario |
| 9 | Bruno collection, environments, exercises | Bruno command-line run |
| 10 | Source manifest, code explorer, architecture explorer | Test that only manifest files are embedded |
| 11 | Quizzes, flashcards, spaced repetition, progress | Scheduling tests |
| 12 | Integration tests and the contract suite across both modes | The suite itself |
| 13 | Structured logs, health, readiness, metrics, graceful shutdown | Endpoint tests |
| 14 | Dockerfiles, Compose, Nginx, Windows guidance | Clean clone, three commands, lab opens |
| 15 | Demo build, service worker, Pages workflow | Published site, refresh on `/learn` works |
| 16 | Security review against section 10 | Checklist with evidence per item |
| 17 | **Your exercise:** integrate the Study Progress API | Reference solution on a separate branch |
| 18 | Final documentation and revision plan | — |

---

## 12. Initial learning checklist

Before Phase 2, you should be able to answer these without looking. They are the questions the first quizzes will ask.

- [ ] Why does the browser never call a downstream REST API directly?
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

## Decisions confirmed on 1 December 2026

1. **Repository name `api-learning-lab`.**
2. **Four API containers instead of six.**
3. **Authorisation code with PKCE for sign-in**, with a development-token endpoint for Bruno. The simpler alternative is the development-token endpoint only, which teaches less about real sign-in.
4. **Study Progress left unintegrated** as your exercise, with the reference solution on a separate branch.
