# Browser edition · operation and verification

[Download the browser ZIP](https://github.com/adamhearst5-byte/api-learning-lab/raw/refs/heads/main/docs/API-Lab-Browser.zip) · [Printable guide](API-Lab-Guide.pdf) · [All exercises](learning-roadmap.md)

## Run it

[Open the GitHub Pages edition](https://adamhearst5-byte.github.io/api-learning-lab/) or use the offline copy. For offline use, extract the ZIP. Open **index.html** in an approved current browser. Keep the same file location and browser profile for revision. No software installation, work account or local HTTP listener is needed. If local HTML is restricted, ask IT about serving the unmodified file from an approved HTTPS location. Do not change corporate security settings.

The file includes the interface, fonts, teaching examples and fictional data. All course actions run in memory. The optional GitHub and Microsoft reading links take you online when selected. The portal uses fictional roles and never asks for a password. Only use invented inputs.

## Ask the tutor

Use **Ask tutor** for offline search or **Explain stage** for a selected trace event. Optional Claude responses require the separate [private tutor setup](lab-tutor.md). The hosted edition sends a request to its own tutor endpoint only when enabled. The standalone file keeps outbound connections blocked.

## Web and IDE together

Place the browser on one side of the screen and the extracted [source](https://github.com/adamhearst5-byte/api-learning-lab/archive/refs/heads/main.zip) on the other. You can read the source without installing dependencies or running scripts. In **All 18 phases**, each exercise lists its file. Phase 2 also includes a searchable set of seven source excerpts.

1. Run the first lesson. Open **View trace** and choose stage 15. Look at the request ID.
2. In the editor, find [installBrowserLab](../apps/learning-ui/src/browser/install.ts). Follow the request to [runOperation](../apps/learning-ui/src/browser/operation.ts) and the [shared resolvers](../packages/bff-core/src/index.ts).
3. Open [services.ts](../packages/bff-core/src/services.ts). Find the assignment check and compare it with the scope check.
4. Select the read-only role and try learner-002. Predict whether the downstream handler will run. Verify your answer in the trace.
5. Repeat with learner-999. Find the missing-record decision in the [catalogue](../packages/fictional-api-core/src/apis/module-catalogue.ts).

## What the simulation represents

| Exercise | What runs | What is modelled |
|---|---|---|
| Lessons, playground and portal | Apollo Client, GraphQL.js, shared permission checks, contract validation, REST handlers, in-memory mutations | HTTP transport, demo identities and application labels |
| Identity | Web Crypto challenge and temporary signatures, claim checks, expiry, clock and grant-cache tests | Sign-in provider, access decisions at separate recipients, consent, MSAL prompt and recovery. The workshop runs separately from the portal |
| Faults and tests | Fixed examples, assertions, selected real shared services and resolvers | Browser policy, identity and network failure conditions |
| HTTP | REST handler and GraphQL execution against equivalent records | Network exchange. The curl and Bruno examples are optional ways to repeat the comparison in Node |
| Operations | Route, service state, readiness, drain and log simulations, release review | Docker Compose, Nginx, ports and service failures. The controls affect this workshop only |
| Capstone | Mapping decisions checked against six sample outcomes. Four shuffled incidents test reasoning and evidence | The exercise checks selected integration choices. The [separate worked solution](https://github.com/adamhearst5-byte/api-learning-lab/tree/phase-17-study-progress-reference) implements the integration |

Use **View trace** to inspect these exchanges. No API traffic is expected in the browser Network panel for the standalone edition. The Node edition lets you practise real HTTP inspection, ports and the downstream gateway.

## Build and verify on a permitted development machine

From the source root, use the Node version in [the version file](../.nvmrc). Run these commands in order.

```sh
npm ci
npm run check
npm run test:web
```

The last command uses an installed Chrome, or the executable named by `CHROMIUM_PATH`. It starts a temporary loopback static server for the nested-host test. Only maintainers running this test need a server. The course runs directly from the file.

For a browser build alone, use `npm run build:web`. The [build script](../apps/learning-ui/build-web.ts) produces `apps/learning-ui/dist/browser/index.html`. Distribute that file as the only entry at the root of the browser ZIP. When sharing updates, rebuild the ZIP after changing the code. Hosting is optional. An approved static host can serve the same HTML under a subdirectory without a rewrite rule. The browser uses routes like `#/learn/lesson/http`. GitHub Pages serves the root of the dedicated `gh-pages` branch in this repository. Only publish the checked browser build as `index.html` alongside an empty `.nojekyll`. Do not publish the Worker, local configuration or a custom domain file. Updating `main` alone does not replace that snapshot.

To refresh the site, run `npm ci`, `npm run check` and `npm run test:web` on the reviewed source. In a separate checkout of `gh-pages`, replace only `index.html` with the browser output. Commit it and push to `gh-pages` without force. Check **Actions → pages build and deployment** and open the live site in a fresh tab. To roll back, revert the latest publish commit on that branch.

## Checks performed on this edition

- Installed from the lockfile in a clean copy. Ran lint, format, TypeScript, backend and UI tests, then built both editions. Compared the packaged HTML byte for byte with the clean build.
- Completed six lessons in Chromium from a local file, inspected a REST event, repeated a write, reloaded saved progress and tested a phase tick. Checked layouts at 320, 768 and 1280 pixels. Loaded and refreshed a nested static route.
- Rehearsed silent sign-in, interaction recovery and sign-out. Compared four HTTP pairs, ran all 14 regression cases, exercised shutdown, ran the capstone checks and created one support case. The automated browser run recorded no external requests.
- Checked role isolation, cancellation, malformed input, trace redaction, keyboard access to definitions, Escape behaviour and focus recovery. Verified progress decoding rejects unknown IDs. The build uses a script hash and disables outgoing connections. The checks cover this teaching app and do not constitute a security certification, external dependency advisory scan or full accessibility audit.
- Ran both Bruno collections against the local Node lab in direct and downstream gateway modes. Windows PowerShell execution and managed desktop policies require a separate environment.
