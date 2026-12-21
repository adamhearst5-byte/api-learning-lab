# API Learning Lab · Personal tutor

[**Open API Learning Lab**](https://adamhearst5-byte.github.io/api-learning-lab/) · [How to use it](https://adamhearst5-byte.github.io/api-learning-lab/#/learn/guide) · [All 18 phases](https://adamhearst5-byte.github.io/api-learning-lab/#/learn/workshops)

The public site runs the exercises and Lab notes in your browser. Visitors cannot spend your Claude credits. For Claude, start your local lab and select **Ask tutor → Local lab notes → Open in my local lab**. Then open the tutor and tick **Ask Claude** in the new tab.

**This branch includes the Phase 17 worked solution.** [Inspect the solution](docs/study-progress-solution.md) or [go back to the starter](https://github.com/adamhearst5-byte/api-learning-lab/tree/phase-7a-adviser-identity). The reference portal shows study progress for the selected fictional learner.

[**Download the browser edition**](https://github.com/adamhearst5-byte/api-learning-lab/raw/refs/heads/main/docs/API-Lab-Browser.zip) · [Start here](docs/start-here.md) · [Printable guide](docs/API-Lab-Guide.pdf) · [Source ZIP for your IDE](https://github.com/adamhearst5-byte/api-learning-lab/archive/refs/heads/main.zip)

Extract the browser ZIP and open **index.html** in an approved modern browser. The whole course runs in one tab, with no Docker, Node.js, terminal, account or administrator access required. Use invented data only.

**[Ask the lab tutor](docs/lab-tutor.md)** from any screen. In a request trace, select **Explain stage**. The browser ZIP searches lab notes and code excerpts offline. For optional Claude answers, configure a private host or loopback server with your own server-side key. Never enter your key in chat.

Choose **Start lesson → Run request → View trace**. Look for the name in the response, read the matching source and answer the challenge. The six lessons teach the foundations. Open **All 18 phases** for the workshops, exercises and file paths. Hover, focus or tap dotted words for examples.

| What to try | Where to go |
|---|---|
| Read a field, break a query and retry a write | Dashboard, Playground and Sandbox |
| Follow the data into code | Explore, Read the code and the IDE walkthrough in Phase 2 |
| Rehearse PKCE, app grants and MSAL sign-in recovery | Phase 7 · Identity workshop |
| Diagnose faults and compare REST with GraphQL | Phases 8–12 · Debugging lab, HTTP comparison, tests and 14 fault cases |
| Stop a service, compare routes and review a release | Phases 13–16 · Operations lab and static hosting exercise |
| Build a mapping, diagnose fresh failures and plan revision | [Phases 17–18](docs/final-assessment.md) |

In browser mode, actual GraphQL parsing, resolvers and fictional REST handlers run in memory. The browser simulates the network, Microsoft sign-in and deployment. No tenant or external API is involved. Reloading resets service records and traces. Use the same file and browser profile to keep course progress where storage is available. The phase checkboxes are self-assessments. The six lesson scores require a successful experiment and challenge.

[Apprentice practice sheet](docs/practice-sheet.md) · [Roadmap](docs/learning-roadmap.md) · [Verification notes](docs/browser-edition.md)

## Start the lab

The following instructions are for the **optional Node edition** with actual loopback HTTP ports. You can complete the browser course without running these commands.

Install Node.js 24.24.0 with npm. Extract the [course ZIP](https://github.com/adamhearst5-byte/api-learning-lab/archive/refs/heads/main.zip) or check out the course branch. In the folder containing `package-lock.json`, run these commands one at a time.

```sh
npm ci
# Create .env from .env.example if it does not exist. Keep any existing .env.
npm run dev
```

Keep the terminal open and visit **[API Lab](http://127.0.0.1:5173/)**. **[Ask the lab tutor](docs/lab-tutor.md)** from any screen. In a request trace, select **Explain stage**. The browser ZIP searches lab notes and code excerpts offline. For optional Claude answers, configure a private host or loopback server with your own server-side key. Never enter your key in chat.

Choose **Start lesson** and then **Run request**. Find `displayName` in the reply. Select **View trace** to follow the request and **Read the code** to see which lines produced the result. Answer the challenge to finish the lesson. Hover over a dotted term, focus it with the keyboard or tap it for an example.

You are the person learning. The **Sandbox** is a fictional support portal that supplies realistic test data. Its “learners” are example records. Two demo roles let you practise permission checks without a sign-in. Use invented data only. Never enter real credentials or work information.

## Addresses in the Node edition

| Goal | Open locally |
|---|---|
| Learn one concept and run an experiment | [Dashboard](http://127.0.0.1:5173/learn) |
| Modify a query, variables and the demo role | [Playground](http://127.0.0.1:5173/learn/playground) |
| Explore how one browser call reaches three REST services | [Explore](http://127.0.0.1:5173/learn/architecture) |
| Review missed questions or choose a topic | [Practice](http://127.0.0.1:5173/learn/practice) |
| Predict the status, error and data shape, then run assertions | [API test bench](http://127.0.0.1:5173/learn/tests) |
| Diagnose five broken requests and try fixes | [Debugging lab](http://127.0.0.1:5173/learn/debug) |
| Repeat a lookup outside the browser | [HTTP with curl and Bruno](http://127.0.0.1:5173/learn/http) |
| Look up a term and see an example | [Glossary](http://127.0.0.1:5173/learn/glossary) |
| Print a guide for the next person | [How to use](http://127.0.0.1:5173/learn/guide) |

Course progress is saved in this browser at this address. **Progress settings** lets you reset it. The dashboard counts completed lessons separately from correct practice answers. Missed questions return first. Reviews are scheduled after 1, 3, 7 and 14 days of successful practice. Each person should use their own browser profile.

Stop with Ctrl+C. The next time, run `npm run dev` again. Restarting the server clears sandbox changes and traces while browser progress remains.

## What is available

The course runs locally with Vite, React, Apollo, a GraphQL backend-for-frontend (BFF) and four fictional REST services. The BFF calls four services with simulated application grants, including Study Progress.

The [implementation checklist](docs/implementation-checklist.md) separates working features from the [18-phase roadmap](docs/learning-roadmap.md) and [target architecture](docs/phase-1-architecture.md). The standalone HTML is ready for approved static hosting. The identity and operations workshops simulate external infrastructure.

## Run the checks

After installation, run `npm run check`. It generates typed GraphQL operations, runs ESLint, Prettier and strict TypeScript checks, executes backend and UI tests, then builds both editions. See [browser checks](docs/browser-edition.md) for the optional Playwright run. Use `npm run codegen` after changing a GraphQL document or the schema.

## Explore the sandbox

Open the [local portal](http://127.0.0.1:5173/portal) from **Sandbox**. Vite forwards GraphQL and trace requests to the BFF on port 4100. All four REST services start automatically.

1. Select **Start session**. Filter the modules or open a module to inspect its details.
2. Choose **New request**. Create a fictional case, edit it, escalate it and close it. Reopen its details to see both notifications.
3. Open **API activity** and select **Try a missing learner**. Follow [Trace a request](docs/trace-a-request.md) to find the first failure and explain why HTTP 200 can contain field errors.
4. End the session. Select `learner-003` to see the empty state. Switch demo roles using the top-right menu to test read-only access. Changing roles clears the portal cache and activity history.
5. Press Ctrl+C to stop the lab. Restart to reset the in-memory records.

For the API exercises without Vite, run `npm run dev:backend`. See [Follow a module request through the BFF](docs/first-graphql-request.md) for Bruno and PowerShell examples.

## Try the first Phase 7A permissions exercise

Use **Example Adviser** to view `learner-002`. Switch to **Read-only adviser** and select the same learner again. In **API activity**, choose **First failure**. Stage 9 shows a successful scope check followed by a denied assignment. Open **HTTP inspector** and count the REST calls. The BFF can reject this request before it needs an application grant.

Compare [the Bruno example](bruno/local-graphql/06-unassigned-learner.bru), which queries two learners at once. The same caller can read `learner-001`. The permitted result survives alongside the denied field. Both advisers retain a synthetic assignment for the absent `learner-999` so the missing-record exercise still reaches REST.

The [local host](apps/demo-bff/src/server.ts) supplies the fictional assignments. The [domain services](packages/bff-core/src/services.ts) enforce them. The separate identity workshop uses short-lived, signed teaching examples and models MSAL. The sandbox keeps using demo labels.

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

Each API has a public `GET /health` endpoint. These public labels simulate permissions. Use them only for this local exercise. The local launcher exposes the four services directly for practice. The operations workshop models private services behind one entry point.

In a second PowerShell window, try the following request.

```powershell
$headers = @{ Authorization = 'Bearer demo-modules' }
Invoke-RestMethod 'http://127.0.0.1:4102/learners/learner-001/modules' -Headers $headers
```

Change the learner to `learner-003` and then `learner-999`. Predict the difference between an empty module list and an unknown learner before running each request.

In Bruno, open `bruno/local-apis` and run the whole collection in order. With the Bruno CLI installed, run `bru run` from that folder. The last two requests use the same idempotency key. Compare the returned IDs and the replay header. Reset the hosts before repeating the exercise.

## Layout

```text
apps/learning-ui/src/browser/   Standalone GraphQL and REST transport
apps/learning-ui/       Personal course, React sandbox, generated operations and browser component tests
apps/demo-bff/          Local Apollo Server and HTTP transport
apps/local-apis/        Local Express hosts and development launcher
bruno/local-apis/       Eight REST requests
bruno/local-graphql/    Six GraphQL requests
packages/
  bff-core/             Schema, resolvers, services, API client and token cache
  validation/           Zod schemas: the contract for every fictional API
  fixtures/             All synthetic data, in one place
  fictional-api-core/   The four fictional REST APIs, with no web framework
docs/
  start-here.md
  practice-sheet.md
  http-practice.md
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
