# API Learning Lab

A fictional Study Support Portal built to learn API integration by running it, tracing it, breaking it and fixing it.

**Everything in this repository is invented.** The organisation, the applications, the APIs, the learners and every identifier are synthetic. It is for education only.

## What it will be

- A React frontend talking to a GraphQL backend-for-frontend (BFF).
- Four fictional REST APIs behind the BFF, with OAuth 2.0 between them.
- A learning area that shows each request moving through every layer.
- Two ways to use it: the full lab on your own computer with Docker Compose, and a static demo on GitHub Pages.

The full design is in [docs/phase-1-architecture.md](docs/phase-1-architecture.md).

## Where it is now

The project is built in phases. Progress is tracked in [docs/implementation-checklist.md](docs/implementation-checklist.md).

| Done | Not yet |
|---|---|
| Design (Phase 1) | The BFF, the React application, the identity provider |
| Workspace and strict TypeScript (Phase 2, in part) | Docker Compose and the one-command start |
| Contracts, synthetic data and the four fictional APIs, without a web server around them (Phase 3, in part) | The GitHub Pages demo |

There is nothing to open in a browser yet. What exists can be type-checked and tested.

## Run the checks

You need Node.js 24.24.0 (see `.nvmrc`) and Git. In PowerShell, from the repository folder:

```powershell
npm ci
npm run check
```

`npm run check` runs ESLint, Prettier, strict type-checks and the tests. Expect 58 passing tests.

## Layout

```text
packages/
  validation/           Zod schemas: the contract for every fictional API
  fixtures/             All synthetic data, in one place
  fictional-api-core/   The four fictional REST APIs, with no web framework
docs/
  phase-1-architecture.md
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
