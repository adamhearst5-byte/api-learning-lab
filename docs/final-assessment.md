# Capstone and final assessment

**Goal** · Turn an API contract into a design, then prove you can diagnose and prevent a fault on a different feature.

Open **All 18 phases** and choose **Open exercise** under **Study Progress capstone** or **Independent assessment**. In a running local lab use [the final workshop](http://127.0.0.1:5173/learn/final). In browser mode use the same workshop from the app menu. Both exercises run in memory with fictional examples. They make no network calls. Switch between the two exercise tabs freely. Copy your evidence and revision tasks before leaving or refreshing the page.

## Phase 17 · Rehearse an integration

Your adviser needs a module progress panel. It must show the percentage and most recent activity for each module and keep the rest of the page usable if progress fails. Study Progress is a fictional REST service. Your own course scores are a separate feature.

1. Select **17 · Study Progress**. Inspect the contract and a sample body. Find the outer learner ID and the individual rows inside the array.
2. Enter the route template, audience and read scope. Explain why the browser’s adviser role and the service’s application permission answer different questions.
3. Map the three portal fields to the correct source properties. Decide which safeguards belong before the call and which depend on the returned data.
4. Choose **Run six checks**. Select a result and compare the expected outcome, observed outcome and REST read count. On a successful lookup, open **Inspect mapped rows** and compare the preview with the sample body.
5. Change one design choice at a time. Rerun the suite. When all six checks pass, deliberately remove a guard. Predict which check will fail, then restore it.

| Case | Evidence to explain |
|---|---|
| Enrolled | One record can contain multiple module rows. Percentages and assessment counts have different meanings. |
| No enrolments | The screen can show an empty state after a successful lookup. |
| Unassigned reader | No service request should leave the BFF. |
| Impossible count | The submitted count exceeds the total even though both values are numbers. |
| Wrong record | A well-formed response belongs to a different learner. |
| No activity yet | A missing activity date is allowed. A zero percentage is meaningful. |

### Independent coding task

The browser exercise tests your decisions against the project’s fixtures and schema. The starter keeps Study Progress REST-only. For an end-to-end implementation, work on your own branch.

- Read the [service contract](../packages/fictional-api-core/src/apis/study-progress.ts), [transport schema](../packages/validation/src/index.ts) and [fixtures](../packages/fixtures/src/index.ts). Sketch the route from a selected portal record to a progress row.
- Design your own GraphQL field, resolver, service, application grant, client and mapper. Include permission and record checks. Regenerate typed operations with `npm run codegen`.
- Add a portal panel with loading, empty and failure states. Keep useful sibling fields visible. Cover direct and gateway routing, including quota and error behaviour.
- Write tests for all six cases. Count outgoing requests on a denial. For bad data, use a deterministic fixture and check that the UI presents a safe error. Run `npm run check` and retain the test results.

The coding task remains yours. Passing the browser simulation does not modify the API or complete the coding task. Keep any worked solution on a separate branch.

## Phase 18 · Diagnose without hints

Set aside one uninterrupted session. The four shuffled incidents concern the module catalogue. Each contains one consumer fault. Use the trace as your evidence and keep the provider’s response fixed.

1. Choose **18 · Final assessment**. Read the ticket, then the trace. Record the earliest stage where the BFF or browser makes the wrong decision.
2. Select **Copy redacted trace**. If your browser blocks clipboard access, select the trace and copy it manually. The trace contains only simulated stage data. Your written explanation stays separate.
3. Write one sentence about what you saw and how it affected the screen. Choose the smallest change that addresses the fault.
4. Build a regression test. Select the input fixture, the result the consumer should produce and how many REST reads it should make.
5. Choose **Run regression test**. Compare the before and after traces. The same test must fail on the broken behaviour and pass after the change. A test that always passes cannot detect this regression. All four fixture checks must also pass.
6. Compare your own explanation with the feedback. Revise if necessary. Resolve all four incidents to open **See revision plan**.

The first submission for each incident determines the score. The app checks the stage, executed test and simulated repair. You assess your explanation yourself. A useful explanation identifies the decision, cites a trace observation and describes the visible effect.

### Evidence sheet

Copy this table into your notes. Keep each redacted trace alongside its row. Never include credentials or private data.

| Incident | First stage and evidence | Minimal change | Test input and expected result | Before / after | What I will revisit |
|---|---|---|---|---|---|
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |
| 4 | | | | | |

**Today**, record the revision tasks from your results and use their lesson links. **Tomorrow**, repeat the hardest test without notes. **In three days**, explain the issue to someone else and demonstrate how the test would catch a repeat. If you passed every case first time, try a negative test in **Practice → API test bench** and explain why an expected error is a passing test.
