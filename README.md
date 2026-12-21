# API Learning Lab

A fictional Study Support Portal built to learn API integration by running it, tracing it, breaking it and fixing it.

**Everything in this repository is invented.** The organisation, the applications, the APIs, the learners and every identifier are synthetic. It is for education only.

## What it will be

- A React frontend talking to a GraphQL backend-for-frontend (BFF).
- Four fictional REST APIs, with separate inbound and downstream gateway exercises. Study Progress remains REST-only until Phase 17.
- A learning area that shows each request moving through every layer.
- Two ways to use it: the full lab on your own computer with Docker Compose, and a static demo on GitHub Pages.

Read the [v2 architecture](docs/phase-1-architecture.md) and the [18-phase learning roadmap](docs/learning-roadmap.md). Start with the [first GraphQL exercise](docs/first-graphql-request.md).

The planned portal teaches two identities. The adviser signs in and the BFF obtains its own application grant for downstream calls. The default exercises use a fictional issuer. An optional local workshop will use MSAL Browser and MSAL React with an isolated Microsoft Entra ID test tenant. The core exercises and GitHub Pages demo require no Microsoft account.

## Where it is now

The project is built in phases. Progress is tracked in [docs/implementation-checklist.md](docs/implementation-checklist.md).

| Done | Not yet |
|---|---|
| Design (Phase 1) | React portal and learning screens |
| Workspace, tooling and CI (Phase 2) | Docker Compose and the one-command start |
| Four local Express APIs and a Bruno collection (Phase 3) | The GitHub Pages demo |
| Local GraphQL BFF and optional downstream gateway (Phase 4) | MSAL sign-in, identity provider and inbound gateway |

You can run the APIs now. The portal UI comes later.

## Run the checks

You need Node.js 24.24.0 (see `.nvmrc`) and Git. In PowerShell, from the repository folder:

```powershell
npm ci
npm run check
```

`npm run check` runs ESLint, Prettier, strict type-checks and the tests. Expect 89 passing tests.

## Start the lab

Run `npm run dev` after installation. This starts the GraphQL BFF on `http://127.0.0.1:4100/graphql` and all four REST APIs. Open [Follow a module request through the BFF](docs/first-graphql-request.md) for a first exercise in Bruno or PowerShell. The endpoint accepts JSON POST requests. There is no web UI yet.

## Compare the two request paths

Use `npm run dev -- --gateway` to insert the local downstream proxy on port 4105. Restart without the flag for direct BFF calls. In either mode the REST listeners remain reachable on loopback for Bruno. The proxy checks the simulated application audience and allows 240 requests per service per minute. An HTTP 429 becomes `RATE_LIMITED` with retry advice in seconds.

The BFF can open, read and close sessions, edit, escalate and close support requests, and retrieve their notifications. It verifies the learner before changing a request. A single REST read has three seconds including one possible application-grant refresh on HTTP 401. Writes never retry automatically. Compare the correlation ID across hops with the different request IDs in [the integration tests](apps/demo-bff/test/graphql.test.ts).

## Try the REST APIs

If you only need REST, use `npm run dev:apis` instead of `npm run dev`. Leave the terminal open. Each app listens on the loopback interface and has an independent in-memory store. Press Ctrl+C and restart to reset all changes. To run one service, use `npm run dev:apis -- module-catalogue-api`.

| API | Port | Example path | Local bearer label |
|---|---|---|---|
| Learner Context | 4101 | /learners/learner-001/profile | demo-context |
| Module Catalogue | 4102 | /learners/learner-001/modules | demo-modules |
| Study Progress | 4103 | /learners/learner-001/progress | demo-progress |
| Support Request | 4104 | /learners/learner-001/support-requests | demo-support-read |

Each API has a public `GET /health` endpoint. These public labels simulate permissions until Phase 7. Use them only for this local exercise. The local launcher exposes the four services directly for practice. The planned Docker lab will keep them on its internal network.

In a second PowerShell window, try the following request.

```powershell
$headers = @{ Authorization = 'Bearer demo-modules' }
Invoke-RestMethod 'http://127.0.0.1:4102/learners/learner-001/modules' -Headers $headers
```

Change the learner to `learner-003` and then `learner-999`. Predict the difference between an empty module list and an unknown learner before running each request.

In Bruno, open `bruno/local-apis` and run the whole collection in order. With the Bruno CLI installed, run `bru run` from that folder. The last two requests use the same idempotency key. Compare the returned IDs and the replay header. Reset the hosts before repeating the exercise.

## Layout

```text
apps/demo-bff/          Local Apollo Server and HTTP transport
apps/local-apis/        Local Express hosts and development launcher
bruno/local-apis/       Eight REST requests
bruno/local-graphql/    Five GraphQL requests
packages/
  bff-core/             Schema, resolvers, services, API client and token cache
  validation/           Zod schemas: the contract for every fictional API
  fixtures/             All synthetic data, in one place
  fictional-api-core/   The four fictional REST APIs, with no web framework
docs/
  phase-1-architecture.md
  learning-roadmap.md
  implementation-checklist.md
```

## Where to start reading

1. `packages/validation/src/index.ts` — what each API accepts and returns, and why TypeScript types alone are not enough.
2. `packages/fictional-api-core/src/pipeline.ts` — the ordered checks every request passes through, and where 401, 403, 404 and 405 come from.
3. `packages/fictional-api-core/src/apis/support-request.ts` — idempotency, state rules and a business header.
4. The tests beside each package. Every test names the risk it protects against.

## Rules for this repository

- Nothing real: no employer code, names, URLs or documents; no personal data; no credentials of any kind.
- `.env` is never committed. `.env.example` contains placeholders only.
- Treat every file and every commit message as public.
