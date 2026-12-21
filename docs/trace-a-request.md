# Trace a request through the portal

**Your challenge** is to explain how an adviser can see a failed lookup when the browser reports HTTP 200. Use the same fictional learner as in the [first GraphQL exercise](first-graphql-request.md).

## Find the failure

1. Run `npm ci` and `npm run dev`. Open the [portal](http://127.0.0.1:5173/portal) and choose **API activity**.
2. Select **Try a missing learner**. This sends a read-only `LearnerOverview` for `learner-999` without updating the dashboard cache. Copy the correlation ID.
3. Select an earlier call, then paste the copied ID into **Find by correlation ID**. The same lookup should reappear. Keep this tab open and stay in the same account.
4. Choose **First failure**. Which service first reported a problem? Compare stages 15, 17, 18, 19 and 20. The three fields run concurrently, so their completion order can change.
5. Open **HTTP inspector**. Expand the GraphQL request and a REST request. Match their statuses to the evidence below.

| Observation | What it means |
|---|---|
| REST 404 and `learner_not_found` | The API handled the lookup and found no such learner. |
| GraphQL field error `NOT_FOUND` | The BFF translated the downstream response into a safe field error. |
| HTTP 200 on `POST /graphql` | GraphQL processed a valid operation. The response body still contains errors. |

Clear the search, dismiss the inspector and choose `learner-003` in the portal. Compare **studyModules** at stage 18. An empty list is a valid result with zero items. A failed field has an error code. For a partial result, the portal can still render the successful fields.

## Compare the paths

- **Direct** — The overview has four HTTP exchanges. One browser call fans out into three REST calls. Stages 14 and 16 are skipped.
- **Gateway** — Stop the server and run `npm run dev -- --gateway`. Reload the portal and repeat the overview. Expect seven HTTP exchanges. At stage 14 match each forwarded ID to the request ID in stage 15.
- **Application grant** — Refresh the learner within a minute. Compare stage 11 with the first call. The BFF can reuse a grant for the same audience and scope until the early renewal window. The simulated adviser label stays at the BFF.
- **Cache** — Open a module, dismiss its details and inspect **Module details**. The browser reads Apollo’s cache. There is no server request for this view.
- **Retry** — In the [integration tests](../apps/demo-bff/test/graphql.test.ts), find the read that receives 401 then 200. Each attempt gets its own request ID. Explain why a write cannot safely use the same automatic retry.

The timeline groups observations by teaching stage. Timestamps show observation order. Durations can overlap and include nested calls. A point event has zero duration. Use the total displayed in the toolbar for elapsed browser request time.

## What the identifiers tell you

The portal creates a correlation ID per GraphQL operation. One click can start a mutation and a follow-up query, each listed separately. The lab uses that ID as its trace lookup key. Each HTTP exchange has a fresh request ID, including the gateway’s forwarded request. The timeline identifies sibling operations by their schema field.

[W3C Trace Context](https://www.w3.org/TR/trace-context/#traceparent-header) defines a `traceparent` header with a version, trace ID, parent ID and flags. A participating service can preserve the trace ID and pass its current span ID as the parent of the next span. This conveys parentage across services. The lab uses its own correlation and request headers and links the two gateway hops explicitly.

## What stays local

The [timeline](http://127.0.0.1:5173/learn/trace) and [inspector](http://127.0.0.1:5173/learn/inspector) share the last 20 browser actions. The BFF keeps up to 100 traces, each with up to 96 events and a five-minute lifetime. An expired or unavailable server trace leaves browser evidence visible. **Unknown** means evidence is missing. **Skipped** means that stage was absent in the recorded path.

Switching accounts or reloading starts a fresh trace session. A copied ID alone cannot retrieve server evidence. The local simulation uses public labels and a temporary session header. Use fictional inputs only. Treat the browser network panel as private because it can display the original headers and bodies.

Follow the [event builder](../packages/request-tracing/src/event.ts), [collector](../packages/request-tracing/src/store.ts) and [redaction tests](../packages/request-tracing/test/tracing.test.ts) to see which values survive.
