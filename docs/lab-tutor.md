# Ask the lab tutor

[Download the browser ZIP](https://github.com/adamhearst5-byte/api-learning-lab/raw/refs/heads/main/docs/API-Lab-Browser.zip) · [Source for your IDE](https://github.com/adamhearst5-byte/api-learning-lab/archive/refs/heads/main.zip)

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
| [Public Pages site](https://adamhearst5-byte.github.io/api-learning-lab/) or browser ZIP | Open the site or index.html and ask a question. Search runs in this tab. The answers are lab notes and excerpts. No key, account or external request is required. |
| Private hosted edition | After a one-time setup, use a browser alone. Cloudflare Access must verify the single owner email configured on the Worker. Enable **Ask Claude** to use your Anthropic account for replies. |
| Node edition | On an approved development computer, run the lab with a key in the server environment. Enable **Ask Claude** in the same panel. |

**Keep your Anthropic key private.** Never paste it into a question, the browser login prompt, a GitHub file, an issue or a build setting. Use only fictional data. Follow your organisation’s rules on third-party AI services, hosting and external requests. Claude API use is billed to the account behind the key. Consider setting a low usage limit before enabling it.

## Learning with your private tutor

Open the private Worker in your browser and sign in through Cloudflare. Only the email selected for this lab can use it. Open **Ask the lab tutor**, turn on **Ask Claude** and try **Check connection**. This checks model access without generating a message. It cannot confirm your credit balance. The public Pages site stays offline for chat.

- Ask “What’s a correlation ID?” and expand the lab source under the reply. Follow up with “Can you give me an example?”.
- For a broader question, tick **Search official docs for my next question** and ask “What does MSAL do when an app needs a token?”. The option resets after one question. A **Claude + Microsoft Learn** reply includes links from the search and separate related lab material. Check the original docs to see which examples apply beyond the lab.
- To inspect public sources without any Claude call, type a question and select **Search Microsoft Learn only · no credits**. The server searches Microsoft Learn using a topic taken from the fictional catalogue. For MSAL, it also retrieves the introductory paragraph of the official overview. It displays an excerpt and up to three links. No credentials or chat text are sent to Microsoft.
- When you select **Search official docs for my next question**, the server sends Claude your question and up to three public Microsoft Learn excerpts. It omits previous messages, code and trace details. Normal token charges apply. This mode checks quotes against the excerpts and shows links to the matching pages. No separate Anthropic search fee applies. A failed search stops before generation. If Claude cannot supply a verified reply, the tutor shows the excerpt labelled **Microsoft Learn** and explains the problem. It never retries a paid request automatically.
- **Lab notes** means local search supplied the answer. If Claude fails, check the message, try **Check connection** or sign in again. The server never returns provider error text or your key.

## Using Claude from your own computer

Start your existing local lab. On the public site choose **Ask tutor → Local lab notes · How to enable Claude → Open in my local lab**. The link opens the matching screen at `127.0.0.1:5173` on the visitor’s own machine. It never points at another person’s PC. In the new tab choose **Ask tutor → Ask Claude**. The tabs have separate progress and chats. A refused connection usually means the local lab is stopped. Do not share your local session or forward its ports. Anyone able to use your running local server could use the key.

## Private host · setup through the browser

This optional deployment gives the owner a separate HTTPS address for using Claude without running Node on the learning computer. The public Pages site stays independent. Only use a personal account and approved services. If you only need Claude locally, skip this setup.

1. In [Workers & Pages](https://dash.cloudflare.com/), connect GitHub and grant access only to `adamhearst5-byte/api-learning-lab`. Use the reviewed `main` branch, repository root, Worker name `api-learning-lab-tutor`, build command `npm run build:tutor` and deployment command `npx wrangler deploy`. Use the Node version in `.nvmrc`. Disable non-production branch deployments. Keep secrets out of the build. The unconfigured Worker returns 503.
2. [Enable Cloudflare Access for the production workers.dev address](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/#manage-access-to-workersdev). Cover the entire hostname, including `/api/tutor`. In Zero Trust, find this Access application. Use one Allow policy for **Emails** with only your individual verified email. Remove any broader rules, bypasses or service access for this application. Use a short session and protect your sign-in account with MFA.
3. In the Worker’s **Settings → Variables and Secrets**, add these runtime values as **Secret**. The first three identify you and the Access application. Do not use a shared mailbox or a whole domain.

| Runtime setting | Value |
|---|---|
| `ACCESS_TEAM` | Team name only. For `training.cloudflareaccess.com` enter `training`. |
| `ACCESS_AUD` | The 64-character application audience tag from this Access application. |
| `OWNER_EMAIL` | The single verified email used in the Allow policy. |
| `ANTHROPIC_API_KEY` | Add your key last, after confirming that a signed-out visitor encounters Access. |

4. Save and deploy the settings. Sign in on the private address. Turn on **Ask Claude** in the tutor when you want a paid reply. A **Lab notes** label indicates local search. Check in a separate private window that a signed-out visitor cannot reach the course. Never share a signed-in browser profile. Sign out at `/cdn-cgi/access/logout` on your private hostname when finished. Clearing chat does not sign you out.
5. To stop billing through the Worker, remove the Anthropic secret and redeploy. If you used the old shared password, remove `LAB_PASSWORD` and retire any older deployments that still accept it. A password alone cannot unlock this version.

The Worker verifies Cloudflare’s token signature, issuer, audience, expiry, application token type and exact owner email for every page and tutor request. A missing setting, invalid token, wrong account or failed key lookup stops the request before Claude. The simulated sandbox roles have no bearing on this check. The optional `ANTHROPIC_MODEL` overrides the default model. The ten requests per minute and two simultaneous requests limit applies per running instance. Set a separate provider spending limit where available.

[Access token validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) · [Worker builds](https://developers.cloudflare.com/workers/ci-cd/builds/) · [Runtime secrets](https://developers.cloudflare.com/workers/configuration/secrets/)

## Optional Node setup

On a permitted development machine, extract the source ZIP and open the repository folder. Run `npm ci`. In the repository root, create a private `.env` file next to `.env.example`. Set `ANTHROPIC_API_KEY` in that file using your editor. Leave the example file unchanged. Do not use a `VITE_` prefix. Git ignores `.env`, but it can still be included if you manually ZIP your folder. Share only the published browser ZIP.

Run `npm run dev:tutor` and open [the loopback lab](http://127.0.0.1:5173/). If your environment already supplies the key, `npm run dev` also works. Restart after changing settings. The tutor endpoint checks the exact loopback host and origin. Do not expose the development server publicly.

## What the tutor can see

- The [knowledge index](../apps/learning-ui/src/tutor/knowledge.ts) contains lessons, definitions, trace stage descriptions, fault cases, route explanations and study notes. A [fixed list of source excerpts](../apps/learning-ui/tutor/material.ts) is assembled at build time. No question can choose a filesystem path or run a command. Only the optional docs mode can search the web.
- Local mode ranks those materials and shows excerpts. It can miss a match. Try a precise term, function name or HTTP status.
- Claude is off by default. For a matching question in standard Claude mode, the server sends your question, the previous Claude question when available, the allowlisted page, previous source identifiers, up to six relevant source cards and the optional stage number, outcome and HTTP status. Suggestions also send a question when selected.
- No automatic capture of request or response bodies, typed playground queries, request IDs, learner records, browser history, cookies or real network traffic. The trace context represents the selected stage only. User-entered text can itself include private information. A basic filter catches some obvious secrets but cannot identify all sensitive material.
- In standard Claude mode the [server](../apps/learning-ui/tutor/answer.ts) asks for an answer supported by exact excerpts. It checks the source identifiers and quotations. Missing or mismatched evidence results in a refusal. A valid quotation cannot prove every claim, so check the source before relying on a generated answer.
- The panel keeps up to twelve turns in page memory. Close and reopen to resume. Reloading the page, navigating to another document or clearing the thread removes the local history. The app has no chat database. External providers handle requests under their own policies.

If Claude fails, the panel falls back to local notes. Check the runtime key, model access, provider limits and host settings. Never post a screenshot containing a secret. The course exercises and HTTP inspector still work without Claude.

[Anthropic Messages API](https://platform.claude.com/docs/en/api/messages/create) · [Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) · [Models](https://platform.claude.com/docs/en/models/overview)
