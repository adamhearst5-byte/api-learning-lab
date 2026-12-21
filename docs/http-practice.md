# HTTP with curl and Bruno

**Can a request return HTTP 200 and still fail to find a learner?** Try the same read through the catalogue, GraphQL and the optional downstream gateway.

## Browser practice

From **All 18 phases**, choose Phase 9. Select a learner and predict both statuses. Choose **Run both requests** and compare the JSON side by side. Repeat for each of the four cases. Expand the optional commands to read the equivalent curl examples. You can complete this exercise without a terminal or Bruno.

## Optional Node practice · prepare two windows

1. In the repository root, run `npm ci` once. Run `npm run dev` and leave it running.
2. Open [HTTP with curl and Bruno](http://127.0.0.1:5173/learn/http). Pick your terminal and the enrolled learner.
3. Open another terminal on the same machine. Copy and run each command separately. Use **Windows PowerShell** for `curl.exe` or **macOS / Linux** for POSIX shells.

The page generates read-only requests. The demonstration labels have meaning only in the fictional lab. Never substitute real tokens or personal information. The local services listen on `127.0.0.1`.

## Read one response

This command uses a demo application identity to read the catalogue from a POSIX terminal.

```sh
curl -sS -i --noproxy '127.0.0.1' -H 'Authorization: Bearer demo-modules' 'http://127.0.0.1:4102/learners/learner-001/modules'
```

In Windows PowerShell, use this command.

```powershell
curl.exe -sS -i --noproxy '127.0.0.1' -H 'Authorization: Bearer demo-modules' 'http://127.0.0.1:4102/learners/learner-001/modules'
```

- **First line** — Find the HTTP status. The `-i` option includes it and the response headers.
- **Headers** — Find `x-request-id` and `x-correlation-id`. Run the command again and identify what changed.
- **Body** — Look below the blank line. Find `items[0].credit_value`. TypeScript Fundamentals carries 20 credits.

Now copy the GraphQL command from the page. It sends JSON to `POST /graphql` on port 4100 with `demo-reader`, a simulated adviser role. The backend uses its own application grant to call the catalogue. Compare `data.studyModules[0].credits` with the original. Find the translation in [mapModule](../packages/bff-core/src/services.ts).

## Change one value

Predict each result before you run it. Change the ID in the REST URL and in the GraphQL variables. The selector on the HTTP page updates both commands. For each run, record the HTTP status, the list or null value and any error code.

| ID | Direct REST | GraphQL | Bruno example |
|---|---|---|---|
| `learner-001` | 200, three modules | 200, three modules | [Get study modules](../bruno/local-graphql/01-get-study-modules.bru) |
| `learner-003` | 200, empty array | 200, empty array | [Empty list](../bruno/local-graphql/02-empty-list.bru) |
| `learner-999` | 404, `learner_not_found` | 200, null and `NOT_FOUND` | [Unknown learner](../bruno/local-graphql/03-unknown-learner.bru) |
| `learner-002` | 200, two modules | 200, null and `FORBIDDEN` | [Compare assignments](../bruno/local-graphql/06-unassigned-learner.bru) |

The last case changes the trust boundary. The catalogue accepts the application grant. GraphQL checks the reader’s assignment first. It can reject this field before contacting the catalogue.

## Reproduce it in Bruno

Open `bruno/local-apis` and `bruno/local-graphql` as separate collections. Send the individual read requests for this exercise. Other requests in the collections can write fictional data.

1. Run [02 Study modules](../bruno/local-apis/02-study-modules.bru). Inspect the URL, headers, body and test result.
2. Run the GraphQL examples linked above. Request 06 compares two learners in one response. Inspect the aliases `permitted` and `denied`.
3. Duplicate the direct REST request. Change its URL to `learner-003`. The original test expects a module. Replace that expectation with `expect(res.getBody().items).to.deep.equal([])` and run it again.

## Add a gateway

Stop the server with Ctrl+C and run `npm run dev -- --gateway`. In the HTTP page, expand **Extra challenge**. Run the direct REST and gateway commands for the missing learner. The [downstream proxy](../apps/demo-bff/src/gateway.ts) accepts requests at `4105/module-catalogue-api`. Both return 404. The [local transport](../apps/demo-bff/src/local.ts) drops the error body, so this proxy returns JSON null.

To see the same route in a browser, open the [playground](http://127.0.0.1:5173/learn/playground), select **Missing record**, run the query and choose **View trace**. Compare stages 14–17. In your browser’s Network panel locate `POST /graphql` and inspect its query, variables and response. Keep headers private. The browser sends one business request while the server handles the downstream calls.

Next, [turn your prediction into an assertion](http://127.0.0.1:5173/learn/tests). Try the missing learner with HTTP 404 first. Which assertion do you need to change?
