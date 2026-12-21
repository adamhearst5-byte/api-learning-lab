# Implementation checklist

Updated at the end of each phase. "Checked" means it was run and passed, not that it was written.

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
- [ ] Verify the GitHub Actions run for lint, formatting, type-check and tests

### Deviations from the brief

- **Test runner.** The brief names Vitest or Jest. The shared packages use Node's built-in test runner instead, because they have no framework to test and it needs no extra dependency. Vitest is still planned for the React application.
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
- [ ] Express hosts for the four APIs (`apps/*`)
- [ ] Real token verification (arrives with the identity provider in Phase 7; tests use a stand-in)
- [ ] Bruno requests against the running APIs

## Phases 4 to 18

Not started. See the roadmap in the architecture document, section 11.
