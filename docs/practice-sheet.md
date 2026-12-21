# API Lab · Apprentice practice sheet

**Your task** is to explain a screen to a teammate. It needs a name, a list of modules and support cases. Sometimes it shows no modules. Sometimes the user cannot see the profile. What evidence tells you which part needs attention?

Allow about 40 minutes, or do the first two activities today and come back later. Follow [Start here](start-here.md) to install the project. Run `npm run dev` and leave that terminal open. All the links to exercises below open your local lab. The demo roles require no sign-in. Use invented data throughout.

## How to practise

Before each run, write down what you expect. Change one thing and compare the two results. If you’re in a lesson, finish each requested run and answer the lesson challenge to save your progress. Keep your own observations separately.

Copy this table into your notes. A **data shape** describes how the reply is organised. For example, a field can hold an object with named properties, a list, an empty list `[]` or the value `null`.

| Run | What I changed | My prediction | HTTP status | Data shape and error code | Trace stage that explains it |
|---|---|---|---|---|---|
| A | First run | | | | |
| B | | | | | |

## 1. Find the name · 5 min

You want to check whether a screen could display a badge. HTTP carries the message. GraphQL lets you describe the fields you need.

1. Open [Your first API request](http://127.0.0.1:5173/learn/lesson/http). Find the URL path, the HTTP method and the learner ID in **Variables**.
2. Choose **Run request**. Read the **Response**. Find the name and write down the chain of properties that leads to it.
3. Open [Playground](http://127.0.0.1:5173/learn/playground). Load **Name only** and run it. Add `programme` on a separate line under `displayName`, inside the same braces. Keep the variables unchanged. Run it again.

**Explain** what changed in the response. Did you need a new URL? If you see `__typename`, which part of the application asked for it? Expand **Sent JSON body** for a clue.

## 2. Connect one screen to three services · 7 min

A backend for frontend (BFF) collects the pieces that a screen needs. A **resolver** is the function that supplies one field. A **trace** is a sequence of observations recorded while a request moves through the application.

1. Open [Follow a request across services](http://127.0.0.1:5173/learn/lesson/trace). Count the top-level fields in the query. Predict how many HTTP calls the browser sends to GraphQL.
2. Choose **Run request → View trace**. Select stage 13. Pair each field with the service that receives its call. Check stage 15 to see which handlers answered.
3. In **HTTP inspector**, count the exchanges. Compare the correlation ID at the top with the individual request IDs. Use [Explore](http://127.0.0.1:5173/learn/architecture) to follow the **Successful read** example.

**Explain** which ID you would give a teammate to find the entire operation. Why might adding up the individual timings overestimate the time you waited?

## 3. Write a check for a missing record · 8 min

An empty list is a useful answer. A failed lookup needs a different message on screen. An **assertion** is a rule a test can check against an actual response.

1. Open [Diagnose a failed lookup](http://127.0.0.1:5173/learn/lesson/errors). Select **Empty list**, then **Run request**. Record the value of `studyModules` for `learner-003`.
2. Select **Missing record**. Predict which columns in your table will change for `learner-999`. Run the request and check **View trace → First failure**.
3. Go to [Practice](http://127.0.0.1:5173/learn/practice) and open the [API test bench](http://127.0.0.1:5173/learn/tests). Set **Test case** to **Missing learner**. Predict **HTTP status**, **GraphQL code** and **Result shape**. Choose **Run test**.
4. Compare the **Expected** and **Actual** columns before changing any answer. Expand **See your assertions in JavaScript**. Which line checks the HTTP response? Which line checks the value of `studyModules`?

**Explain** how a test checking only HTTP 200 could pass for both cases. What else should the test verify?

## 4. Find out who can read a record · 6 min

A **scope** describes a permitted operation, such as reading. An **assignment** determines which particular records the adviser can access.

1. Open [Explore access permissions](http://127.0.0.1:5173/learn/lesson/permissions). Run the query as **Adviser**. Record the answer for `learner-002`.
2. Change only the demo role to **Read-only adviser** and run again.
3. Open **View trace**. Compare the two decisions at stage 9 and look at stage 13. Which layer made the decision? Did it contact the profile service?

**Explain** why granting write access would be an odd fix for this failed read. Compare this trace with the missing record from activity 3.

## 5. Retry without creating a duplicate · 7 min

A **mutation** asks for a change. If the network drops after the service saves it, the caller may have no idea whether that change happened. An **idempotency key** lets this service recognise the same intended change on a later attempt.

1. Open [Retry a write safely](http://127.0.0.1:5173/learn/lesson/writes). This exercise adds one fictional case to the local sandbox. Find the key in the request.
2. Click **Run request** once. Record `data.createSupportRequest.requestId`. In **View trace**, record the HTTP request ID at stage 4.
3. Close the trace and run the same request again without restarting. Compare both IDs with your notes. Open [Sandbox](http://127.0.0.1:5173/portal) and look for **Practice upload** under `learner-001`.

**Explain** why two different HTTP exchanges can represent a single support case. What risk would a fresh key introduce?

## Check your reasoning

<details>
<summary>Open the answer key after trying the activities</summary>

1. **Name.** The browser sends `POST /graphql` with `learner-001`. The path `data.learnerProfile.displayName` leads to **Example Learner One**. Asking for `programme` adds **BSc Software Engineering** at the same URL. Apollo Client also requests `__typename` to identify the object type.
2. **Services.** One GraphQL call triggers three downstream reads. Learner Context supplies the profile, Module Catalogue supplies the modules and Support Request supplies the cases. Direct routing shows four HTTP exchanges. The optional gateway adds three more. The correlation ID groups the whole operation. Each exchange has its own request ID. Parallel calls overlap.
3. **Missing record.** For `learner-003`, the field is `[]` with no GraphQL error. For `learner-999`, the service returns HTTP 404 at stage 15. GraphQL returns `studyModules: null` with `NOT_FOUND`. Both browser requests receive HTTP 200. The test bench gives three passes for `200`, `NOT_FOUND` and `null`. The JavaScript checks `response.status`, compares the error codes and checks `items === null`. The field exists with a null value. Choosing **Field absent** would expect the property to be missing entirely.
4. **Permissions.** The read-only adviser passes the read scope check and fails the assignment check. The BFF reports `FORBIDDEN` and skips the outbound call. The missing-record example reached the REST service. These are different causes of a missing value on screen.
5. **Retry.** The HTTP request ID changes. The case ID stays the same because the service saved the result against the original key and details. A fresh key could create a second case. Reusing a key with different details triggers a conflict in this lab.

</details>

## Try it independently · 5 min

In **Playground**, select **Three services**, then change only the ID in **Variables** to `learner-003`. Predict which pieces the page can still show. Run it and write a two-sentence explanation for the person using the screen, then a second explanation for the developer investigating it. Include one field value and one trace stage in the developer version.

For a further challenge, [compare the direct and gateway paths](trace-a-request.md#compare-the-paths), then revisit [Practice](http://127.0.0.1:5173/learn/practice) to review missed questions.
