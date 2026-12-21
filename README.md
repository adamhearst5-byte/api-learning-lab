# API Learning Lab

A fictional Study Support Portal built to learn API integration by running it, tracing it, breaking it and fixing it.

**Everything in this repository is invented.** The organisation, the applications, the APIs, the learners and every identifier are synthetic. It is for education only.

## What the lab covers

- A React frontend talking to a GraphQL backend-for-frontend (BFF).
- Four fictional REST APIs, with separate inbound and downstream gateway exercises. Study Progress remains REST-only until Phase 17.
- A learning area that shows each request moving through every layer.
- Two ways to use it: the full lab on your own computer with Docker Compose, and a static demo on GitHub Pages.

Read the [v2 architecture](docs/phase-1-architecture.md) and the [18-phase learning roadmap](docs/learning-roadmap.md). Start with the [first GraphQL exercise](docs/first-graphql-request.md).

The local portal uses simulated adviser permissions. The BFF gets its own application grant for downstream calls. A fictional issuer is planned for Phase 7. An optional local workshop will use MSAL Browser and MSAL React with an isolated Microsoft Entra ID test tenant. The core exercises and GitHub Pages demo require no Microsoft account.

## Where it is now

The project is built in phases. Progress is tracked in [docs/implementation-checklist.md](docs/implementation-checklist.md).

| Done | Not yet |
|---|---|
| Design (Phase 1) | Learning dashboard and lessons |
| Workspace, tooling and CI (Phase 2) | Docker Compose and the one-command start |
| Four local Express APIs and a Bruno collection (Phase 3) | The GitHub Pages demo |
| Local GraphQL BFF and optional downstream gateway (Phase 4) | MSAL sign-in, identity provider and inbound gateway |
| React and Apollo adviser portal (Phase 5) | Signed credentials and record permissions |
| [22-stage timeline and HTTP inspector](docs/trace-a-request.md) (Phase 6) | Automated failure scenarios |

## Run the checks

You need Node.js 24.24.0 (see `.nvmrc`) and Git. In PowerShell, from the repository folder:

```powershell
npm ci
npm run check
```

`npm run check` generates typed GraphQL operations, runs ESLint, Prettier and strict TypeScript checks, executes 98 backend tests and 9 UI tests, then builds the portal. Run `npm run codegen` after changing the schema or the operations during development.

## Start the lab

From the repository root, run `npm run dev` after installation. Open [the local portal](http://127.0.0.1:5173/portal) in a browser. Vite forwards `/graphql` to the BFF on port 4100. All four REST services start automatically. Use invented information only.

1. Select **Start session**. Filter the modules or open a module to inspect its details.
2. Choose **New request**. Create a fictional case, edit it, escalate it and close it. Reopen its details to see both notifications.
3. Open **API activity** and select **Try a missing learner**. Follow [Trace a request](docs/trace-a-request.md) to find the first failure and explain why HTTP 200 can contain field errors.
4. End the session. Select `learner-003` to see the empty state. Switch accounts using the top-right menu to test read-only access. Changing accounts clears the portal cache and activity history.
5. Press Ctrl+C to stop the lab. Restart to reset the in-memory records.

For the API exercises without Vite, run `npm run dev:backend`. See [Follow a module request through the BFF](docs/first-graphql-request.md) for Bruno and PowerShell examples.

## Try the first Phase 7A permissions exercise

Use **Example Adviser** to view `learner-002`. Switch to **Read-only adviser** and select the same learner again. In **API activity**, choose **First failure**. Stage 9 shows a successful scope check followed by a denied assignment. Open **HTTP inspector** and count the REST calls. The BFF can reject this request before it needs an application grant.

Compare [the Bruno example](bruno/local-graphql/06-unassigned-learner.bru), which queries two learners at once. The same caller can read `learner-001`. The permitted result survives alongside the denied field. Both advisers retain a synthetic assignment for the absent `learner-999` so the missing-record exercise still reaches REST.

The [local host](apps/demo-bff/src/server.ts) supplies the fictional assignments. The [domain services](packages/bff-core/src/services.ts) enforce them. Signed adviser tokens and the MSAL workshop are still planned.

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
apps/learning-ui/       React portal, generated operations and browser component tests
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
