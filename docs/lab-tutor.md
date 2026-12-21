# Ask the lab tutor

[Download the browser ZIP](https://github.com/adamhearst5-byte/api-learning-lab/raw/refs/heads/feature/lab-assistant/docs/API-Lab-Browser.zip) · [Source for your IDE](https://github.com/adamhearst5-byte/api-learning-lab/archive/refs/heads/feature/lab-assistant.zip)

Open **Ask tutor** in the lower right of a lesson or the portal. On small screens or in a dialog, look for the speech bubbles. For a specific call, select **View trace → a stage → Explain stage**. Choose **Explain this stage** in chat. Press Escape once to return to the trace. Expand a source under a reply to inspect its definition or code. Shift+Enter adds a line. Enter sends. The bin clears the thread.

Try asking these questions.

- What is a correlation ID?
- Why does HTTP 200 include errors?
- Where is requireAssignment in the code?
- Why is learner-002 forbidden?
- Where can I see network calls?

## Choose a mode

| Mode | What happens |
|---|---|
| Browser ZIP | Open index.html and ask a question. Search runs in this tab. The answers are lab notes and excerpts. No key, account or external request is required. |
| Private hosted edition | After a one-time setup, use a browser alone. The site requires a separate password. Enable **Ask Claude** to use your Anthropic account for replies. |
| Node edition | On an approved development computer, run the lab with a key in the server environment. Enable **Ask Claude** in the same panel. |

**Keep your Anthropic key private.** Never paste it into a question, the browser login prompt, a GitHub file, an issue or a build setting. Use only fictional data. Follow your organisation’s rules on third-party AI services, hosting and external requests. Claude API use is billed to the account behind the key. Consider setting a low usage limit before enabling it.

## Private host · setup through the browser

This is an optional Cloudflare Worker configuration. Choose it only if you are authorised to run the course through that provider. There is no Docker or Node installation on the learning computer. The repository includes the host configuration. No deployment or paid account is created by the build.

1. In [Workers & Pages](https://dash.cloudflare.com/), create an application from GitHub. Select `adamhearst5-byte/api-learning-lab`. Allow access only to this repository. Use a personal account with permission to connect it.
2. Set the production branch to `feature/lab-assistant`. Keep the repository root as the build directory. Set the Worker name to `api-learning-lab-tutor`, build command to `npm run build:tutor` and deploy command to `npx wrangler deploy`. Use the Node version in `.nvmrc` for the build. If necessary, specify it as `NODE_VERSION` in the build settings. Restrict deployments to the reviewed branch.
3. Deploy. The new address should say **Private tutor is not configured** until the runtime secrets are present. A 503 at this stage is intentional.
4. Open the deployed Worker’s **Settings → Variables and Secrets**. Add both entries below as type **Secret**. Save and deploy the settings. These are runtime secrets. Keep them out of the build environment and source files.
5. Open the Worker’s HTTPS address. Enter username `student` and your **LAB_PASSWORD**. Open **Ask tutor**, turn on **Ask Claude** and ask “What is PKCE?” A reply labelled **Claude** has passed the source checks. A **Lab notes** reply came from local search.
6. Keep the address and password private. Use your own browser profile. The browser may remember HTTP login credentials. Clearing the tutor chat does not sign you out of the host. To disable the live service, remove the Anthropic secret and redeploy the settings.

| Runtime secret | Value |
|---|---|
| `ANTHROPIC_API_KEY` | Your Anthropic Developer API key |
| `LAB_PASSWORD` | A different, randomly generated password of 24–128 printable ASCII characters without spaces. Anyone with this password can spend your API credit. |

The optional runtime variable `ANTHROPIC_MODEL` overrides the default `claude-haiku-5-5`. Use a model available to your account that supports structured JSON output. The Worker is for personal use. Its in-memory limit of ten requests per minute and two simultaneous requests applies per running instance. It is not a billing cap. Do not open the service to the public or share the login.

[Cloudflare Git integration](https://developers.cloudflare.com/workers/ci-cd/builds/) · [Build configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) · [Runtime secrets](https://developers.cloudflare.com/workers/configuration/secrets/)

## Optional Node setup

On a permitted development machine, extract the source ZIP and open the repository folder. Run `npm ci`. In the repository root, create a private `.env` file next to `.env.example`. Set `ANTHROPIC_API_KEY` in that file using your editor. Leave the example file unchanged. Do not use a `VITE_` prefix. Git ignores `.env`, but it can still be included if you manually ZIP your folder. Share only the published browser ZIP.

Run `npm run dev:tutor` and open [the loopback lab](http://127.0.0.1:5173/). If your environment already supplies the key, `npm run dev` also works. Restart after changing settings. The tutor endpoint checks the exact loopback host and origin. Do not expose the development server publicly.

## What the tutor can see

- The [knowledge index](../apps/learning-ui/src/tutor/knowledge.ts) contains lessons, definitions, trace stage descriptions, fault cases, route explanations and study notes. A [fixed list of source excerpts](../apps/learning-ui/tutor/material.ts) is assembled at build time. No question can choose a filesystem path, run a command or browse the web.
- Local mode ranks those materials and shows excerpts. It can miss a match. Try a precise term, function name or HTTP status.
- Claude is off by default. For a matching question in Claude mode, the server sends your question, the previous Claude question when available, the allowlisted page, previous source identifiers, up to six relevant source cards and the optional stage number, outcome and HTTP status. Suggestions also send a question when selected.
- No automatic capture of request or response bodies, typed playground queries, request IDs, learner records, browser history, cookies or real network traffic. The trace context represents the selected stage only. User-entered text can itself include private information. A basic filter catches some obvious secrets but cannot identify all sensitive material.
- The [server](../apps/learning-ui/tutor/answer.ts) asks for an answer supported by exact excerpts. It checks the source identifiers and quotations. Missing or mismatched evidence results in a refusal. A valid quotation cannot prove every claim, so check the source before relying on a generated answer.
- The panel keeps up to twelve turns in page memory. Close and reopen to resume. Reloading the page, navigating to another document or clearing the thread removes the local history. The app has no chat database. External providers handle requests under their own policies.

If Claude fails, the panel falls back to local notes. Check the runtime key, model access, provider limits and host settings. Never post a screenshot containing a secret. The course exercises and HTTP inspector still work without Claude.

[Anthropic Messages API](https://platform.claude.com/docs/en/api/messages/create) · [Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) · [Models](https://platform.claude.com/docs/en/models/overview)
