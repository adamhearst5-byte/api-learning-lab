# Study Progress · Phase 17 worked solution

This branch contains the completed integration. Keep the starter version of the course for independent practice. Everything here uses fictional learner records. No sign-in, work data or Docker is needed.

## Check the result in the app

1. Open **Sandbox** in the reference build. Select **Example Adviser** and **learner-001**. Check the first **Study progress** bar. You should see 65% and two of three assessments submitted.
2. Open **API activity** and choose **LearnerOverview**. Find the `studyProgress` events. Look for the assignment check at stage 9, `study-progress.read` at stage 11, the outgoing request at stage 13, the service at stage 15 and validation at stage 17. The browser build handles these exchanges in memory. Only local gateway mode includes gateway stages 14 and 16.
3. Switch to **learner-003**. An empty list shows that no progress has been recorded. Now choose **learner-002** and look for the 0% module with no activity date. Compare the two outcomes.
4. Choose **Read-only adviser** and select **learner-002** again. This learner is outside that role’s assignment. A denied field shows an error and no service call. To see a partial result, use the playground example below.

This panel follows the selected fictional learner. It never reads or changes your API course scores.

## Inspect a mixed result

In **Playground**, select the read-only role and run this operation without variables.

```graphql
query ProgressCheck {
  visible: learnerProfile(learnerId: "learner-001") { displayName }
  restricted: studyProgress(learnerId: "learner-002") {
    moduleId
    percentComplete
    assessmentsSubmitted
    assessmentsTotal
    lastActivityAt
  }
}
```

Expect a populated `visible`, a null `restricted` and a `FORBIDDEN` field error. Switch to the full adviser to see both fields. Keep the two learner IDs different so one field can still succeed during a denial.

## Read the implementation in your IDE

| Question | Where to look |
| --- | --- |
| How is the field typed? | [Schema and resolvers](../packages/bff-core/src/index.ts) define a nullable list of non-null rows. A field failure preserves unrelated data. |
| Which checks happen first? | [Services](../packages/bff-core/src/services.ts) enforce assignment before transport, verify the response owner and map snake_case to camelCase. |
| How does a request reach the right service? | [Client](../packages/bff-core/src/client.ts) selects the fixed progress audience, read scope and route. [Browser](../apps/learning-ui/src/browser/services.ts), [local grants](../apps/demo-bff/src/local.ts) and [gateway](../apps/demo-bff/src/gateway.ts) use that same audience. |
| What happens to a bad response? | [Validation](../packages/validation/src/index.ts) rejects invalid percentages and impossible submission counts. The mapper also checks the GraphQL integer limit. The caller sees `INVALID_RESPONSE`. |
| Why does a missing catalogue still show progress? | [StudyProgress](../apps/learning-ui/src/StudyProgress.tsx) joins titles by module ID and falls back to the ID. [LearnerOverview](../apps/learning-ui/src/operations.graphql) requests both fields in one operation. |
| How is learner data kept separate? | [Apollo cache](../apps/learning-ui/src/client.ts) embeds progress under the learner-specific field. A module ID alone cannot identify a learner’s progress. |

## Prove the behaviour

Check the [HTTP tests](../apps/demo-bff/test/graphql.test.ts), [browser tests](../apps/learning-ui/test/browser.test.tsx) and [portal tests](../apps/learning-ui/test/portal.test.tsx). One HTTP test supplies a response for the wrong learner, then invalid percentages and assessment totals. In each case the catalogue remains usable. The browser test confirms that an overview reaches four distinct service handlers without any network calls.

For optional local verification, run `npm ci` and `npm run check` from this branch’s root. Run `npm run dev` for the direct path or `npm run dev -- --gateway` for the local gateway. Stop one before starting the other. The browser-only build needs neither local command once hosted.
