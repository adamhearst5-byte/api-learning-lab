# API Lab · Start here

Open **Ask tutor** on any screen, or select **Explain stage** in the trace. [See the chat guide](lab-tutor.md) for offline answers, optional Claude setup and exactly what is shared.

## Use the browser edition

1. [Open the live lab](https://adamhearst5-byte.github.io/api-learning-lab/) in your browser. For offline use, [download API-Lab-Browser.zip](https://github.com/adamhearst5-byte/api-learning-lab/raw/refs/heads/main/docs/API-Lab-Browser.zip) and extract it to an approved folder. Open **index.html** in an up-to-date browser. Keep the file in one place. No command prompt or installation is required.
2. Look for **Browser simulation** above the dashboard. Choose **Start lesson** and predict what the server would return. Select **Run request** and look for `Example Learner One` inside `data`.
3. Select **View trace** and inspect stage 15. This is where the simulated call reaches a REST handler. Close the dialog and expand **Read the code**. Try the challenge to record your progress.
4. Select **All 18 phases** and open an exercise. Tick a phase when you can explain the evidence yourself. The score on the dashboard covers the six guided lessons. **Practice** revisits missed questions.
5. To explore the code alongside the app, [download the source ZIP](https://github.com/adamhearst5-byte/api-learning-lab/archive/refs/heads/main.zip), extract it and open the folder in your IDE. Find the path printed on each phase card. Phase 2 has an offline source viewer if you cannot install an editor.
6. Select **How to use → Print / Save PDF** for two A4 sheets, or use [the supplied PDF](API-Lab-Guide.pdf). Share the ZIP and guide together. Each person opens their own copy.

**Who are the learners?** You are practising with a fictional support portal. Its learner records are sample data. The two advisers let you compare different permissions. They have no passwords or connection to your workplace. In the sandbox choose the read-only adviser and try learner-002. Compare the result with the same record under the other role.

**What stays saved?** The tab holds your fictional service data, trace history and current exercises. Reloading resets the services. The browser saves lesson progress, phase ticks and revision scores locally when permitted. Moving the file, switching profiles, private browsing or site-data restrictions can prevent recovery. Copy the final assessment’s revision plan before leaving the page.

**What if my work PC blocks local HTML?** Follow your organisation’s policy. Ask IT for an approved HTTPS location for the single file. No proxy changes, extensions, credentials, Docker or local port access are needed. Only use fictional values. Viewing linked source files online requires access to GitHub.

[Apprentice practice sheet](practice-sheet.md) · [Final assessment](final-assessment.md) · [How the simulation works](browser-edition.md)

## Optional Node edition

Use this section only to practise with real loopback HTTP calls on a computer where development tools are permitted. The localhost links below require the Node edition.

### Set up once

Install [Node.js](https://nodejs.org/) with npm. Use the version in [.nvmrc](../.nvmrc), currently 24.24.0. You need an internet connection for the initial download and installation.

Choose **one** way to get the project.

- **ZIP** — Extract the ZIP you received, or open the [course branch on GitHub](https://github.com/adamhearst5-byte/api-learning-lab/tree/main) and choose **Code → Download ZIP**. Extract it. Open the folder containing `package-lock.json`. On Windows, right-click a blank area in that folder and choose **Open in Terminal**.
- **Git** — If you have Git installed, open PowerShell or a terminal in the parent folder and run these two commands.

```sh
git clone -b main https://github.com/adamhearst5-byte/api-learning-lab.git
cd api-learning-lab
```

From the project folder, run these commands one at a time.

```sh
npm ci
# Create .env from .env.example if it does not exist. Keep any existing .env.
npm run dev
```

Keep the terminal open. When the server is ready, open **[http://127.0.0.1:5173/](http://127.0.0.1:5173/)**. This address points to your own computer. Each person you share the project with runs their own copy.

### Complete a first lesson

1. Open [Your first API request](http://127.0.0.1:5173/learn/lesson/http) from **Dashboard**. Read the example and predict which information the server will return.
2. Select **Run request**. Look for the method `POST` and the destination `/graphql`.
3. Find **HTTP 200** in the response. Follow `data → learnerProfile → displayName` to **Example Learner One**. The status tells you how the request went. The body contains the name.
4. Expand **Read the code** to see a highlighted line from the project. Select **View trace**. At stage 15, find the service that handled the lookup. Close the trace.
5. Try the lesson challenge. Read the feedback and retry if necessary. Completing the experiment and answering correctly completes the lesson. Return to **Dashboard** to check **Core progress**.

### Stop and resume

Press **Ctrl+C** in the terminal to stop the lab. Your next visit only needs `npm run dev` in the project folder and the same browser address. Restarting resets the fictional API records. The browser keeps your learning progress separately.

### Find your way around the Node edition

| Open | What to try |
|---|---|
| [Dashboard](http://127.0.0.1:5173/learn) | Start any of six lessons. Follow the suggested next lesson or revisit a topic. |
| [Playground](http://127.0.0.1:5173/learn/playground) | Edit a read-only GraphQL query. Try adding `programme` below `displayName` in the name lookup. Run it again and compare the replies. |
| [Explore](http://127.0.0.1:5173/learn/architecture) | Select a step in the diagram and explain which job that component performs. |
| [Practice](http://127.0.0.1:5173/learn/practice) | Work through 18 questions. Missed questions come back for review. |
| [Practice → API test bench](http://127.0.0.1:5173/learn/tests) | Pick a scenario and predict the HTTP status, GraphQL error and data shape. Select **Run test**. Each assertion compares one prediction with the live response. |
| [Glossary](http://127.0.0.1:5173/learn/glossary) | Search by term or example. Hover over, focus or tap dotted words during a lesson. |
| [Practice → Debugging lab](http://127.0.0.1:5173/learn/debug) | Predict where a request fails. Inspect the real reply, change one thing and retest. |
| [Practice → curl and Bruno](http://127.0.0.1:5173/learn/http) | Repeat a lookup in a terminal and compare the fields returned by REST and GraphQL. |
| [Sandbox](http://127.0.0.1:5173/portal) | Play the adviser. Select a record or create a fictional support request. Open **API activity** to inspect the calls. Choose **API Lab** to return home. |
| [How to use](http://127.0.0.1:5173/learn/guide) | Print the two sheets or save them as a PDF. For a new starter, share the project ZIP or branch link alongside the guide. |

### Practise by changing one thing

Open the [self-study activity sheet](practice-sheet.md) for a sequence of experiments with prompts and a fold-out answer key. Try these shorter tasks whenever you have five minutes.

- **Empty or missing?** Select `learner-003` in the sandbox. The module list is empty. Now choose **API activity → Try a missing learner → First failure**. The absent `learner-999` causes a REST 404. Can you explain why GraphQL still returned HTTP 200? [Follow the trace](trace-a-request.md).
- **Who has access?** View `learner-002` as **Example Adviser**. Use the demo role menu to switch to **Read-only adviser** and select the same learner again. Inspect stage 9. The read-only role can read assigned records, but this learner is outside its assignment.
- **Where did the gateway go?** Direct requests skip stages 14 and 16. Stop the lab, run `npm run dev -- --gateway` and reload the page. Compare the request IDs for the two paths.

### If you get stuck

| Symptom | What to check |
|---|---|
| The terminal cannot find npm | Reopen the terminal after installation. Check `node -v` and `npm -v`. |
| npm cannot find the lockfile | Open the folder containing both `package.json` and `package-lock.json`. Run `npm ci` there. |
| A port is busy | Stop any earlier lab with **Ctrl+C**. The app uses ports 5173 and 4100–4104, plus 4105 in gateway mode. |
| The page fails to load or a request cannot connect | Check the terminal for startup errors. Run `npm run dev` from the project folder and reopen the dashboard. |
| The dashboard is missing | Check the branch or ZIP contains `apps/learning-ui/src/learning`. Use the root address above. The `/portal` address opens the sandbox. |
| A lesson is incomplete | Finish every requested run, including both variants where shown, then answer the lesson challenge. Standalone practice records answers separately. |
| Progress has disappeared | Use the same computer, browser profile and exact address. Private windows and disabled site storage can prevent saving. **Progress settings** lets you deliberately clear your history. |

Keep experiments fictional. Avoid entering work data, real credentials or access tokens. Share the project files and guide. Browser progress stays on each person’s device.
