# Follow a module request through the BFF

**Question** — The portal has an empty module list. How can you tell whether a learner has no modules, the learner is missing or the catalogue returned unusable data?

## 1. Run the request

From the repository root, run `npm ci` once and then `npm run dev`. This starts the GraphQL backend-for-frontend (BFF) and the four REST APIs on your computer. Use fictional data only. The local launcher accepts public demonstration labels. The [local portal](http://127.0.0.1:5173/portal) also starts. Its LearnerOverview operation requests the same module fields alongside profile and support data. OAuth comes later.

Open `bruno/local-graphql` in Bruno and run **01 Get study modules**. Alternatively, use a second PowerShell window.

```powershell
$headers = @{
  Authorization = 'Bearer demo-reader'
  'X-Channel' = 'LEARNING_PORTAL'
  'X-Correlation-ID' = 'first-module-request'
}
$body = @{
  query = 'query GetStudyModules($id: ID!) { studyModules(learnerId: $id) { moduleId title credits } }'
  variables = @{ id = 'learner-001' }
} | ConvertTo-Json -Depth 4
$result = Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:4100/graphql' -Headers $headers -ContentType 'application/json' -Body $body
$result | ConvertTo-Json -Depth 6
```

Look for **TypeScript Fundamentals** and its 20 credits. In Bruno, compare the response to **02 Study modules** in `bruno/local-apis`. Find the original field name for `credits` and identify which REST fields disappeared.

## 2. Follow the code

| Stop | What to look for |
|---|---|
| [Express and Apollo](../apps/demo-bff/src/server.ts) | The local reader has `portal.read`. The resolver receives the caller identity and scopes. |
| [Schema and resolvers](../packages/bff-core/src/index.ts) | `GetStudyModules` is the client's operation name. The schema field `studyModules` selects the resolver. It checks the scope and learner ID. |
| [API client](../packages/bff-core/src/client.ts) | The client builds the REST path and sends a separate application grant. A new request ID identifies this hop. The correlation ID links both hops. |
| [Token cache](../packages/bff-core/src/tokens.ts) | The audience and scope form the cache key. Concurrent requests can share one renewal. |
| [Catalogue](../packages/fictional-api-core/src/apis/module-catalogue.ts) | The handler distinguishes a missing learner from an empty enrolment list. |
| [Response contract](../packages/validation/src/index.ts) | The client runs `moduleListSchema.safeParse` on the returned JSON. |
| [Service and mapper](../packages/bff-core/src/services.ts) | The service checks the learner ID and maps `credit_value` to `credits`. GraphQL returns the selected fields. |

## 3. Predict, run and compare

Run requests 02 and 03 in the GraphQL collection. In PowerShell, change the ID in `variables` and rerun the body and request commands. Predict the HTTP status, `data.studyModules` and any error code first.

| Learner | HTTP | GraphQL result | Meaning |
|---|---|---|---|
| `learner-001` | 200 | Three modules | Enrolled learner |
| `learner-003` | 200 | `[]` | Known learner with no modules |
| `learner-999` | 200 | `null` and `NOT_FOUND` | No learner with that ID |

A malformed catalogue response produces `INVALID_RESPONSE`. The final [GraphQL integration test](../apps/demo-bff/test/graphql.test.ts) supplies an invalid catalogue response while a second field succeeds. The UI should keep the successful field visible and show an error for the failed field.

## 4. Try a write

Run requests 04 and 05. Both ask to create a support request. Compare the adviser labels and the GraphQL results. Repeat request 05 without changing the key. Check that you get the same request ID.

Press Ctrl+C to stop. Restarting resets the data and the token cache.
