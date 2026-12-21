export interface Question {
  prompt: string;
  choices: string[];
  correct: number;
  explanation: string;
}

export interface Lesson {
  id: string;
  title: string;
  summary: string;
  minutes: number;
  concept: string;
  example: string;
  task: string;
  inspect: string;
  source: string;
  questions: Question[];
}

export const lessons: Lesson[] = [
  {
    id: 'http',
    title: 'Your first API request',
    summary: 'Send a request and find the answer in the response.',
    minutes: 5,
    concept:
      'An API is a set of rules for asking software to do something. Your browser sends an HTTP request to an address called an endpoint. The server replies with a status code and a body that can contain data.',
    example:
      'Imagine a name badge that needs filling in. You supply a fictional record number, learner-001. The API looks up the name to print.',
    task: 'Select Run request. Look for POST, the HTTP method, and /graphql, the endpoint that receives your question.',
    inspect:
      'Read the response body from the outside in. Open data, then learnerProfile, then find the value beside displayName.',
    source: 'apps/demo-bff/src/server.ts',
    questions: [
      {
        prompt: 'Where will you find the name the API sends back?',
        choices: ['The request URL', 'The response body', 'The HTTP status code'],
        correct: 1,
        explanation:
          'The response body holds the returned data. The URL tells you where the request went and the status code summarises the HTTP result.',
      },
      {
        prompt:
          'A profile shows the wrong person. What would you check first in the outgoing request?',
        choices: ['The learner ID sent', 'The operation name', 'The requested profile fields'],
        correct: 0,
        explanation:
          'The learner ID tells the server which record to look up. Compare it with the record you selected before investigating the server.',
      },
      {
        prompt:
          'The browser sent POST to fetch a name. What tells you whether the operation asked to change any data?',
        choices: [
          'The HTTP status code',
          'The URL of the endpoint',
          'The GraphQL operation in the request body',
        ],
        correct: 2,
        explanation:
          'This endpoint accepts both reads and writes by POST. A GraphQL query asks for data, while a mutation asks the server to make a change.',
      },
    ],
  },
  {
    id: 'graphql',
    title: 'Shape a GraphQL response',
    summary: 'Choose the fields a screen needs and see what changes.',
    minutes: 6,
    concept:
      'GraphQL lets you describe the data you want. The fields inside the braces form a selection set. The schema lists which fields you can ask for and the type of each value.',
    example:
      'A badge needs only displayName. A course directory needs displayName and programme for the very same person.',
    task: 'Run the name-only query first. Keep the learner ID the same and run the version that also requests programme.',
    inspect:
      'Compare the two learnerProfile objects. Look for BSc Software Engineering in the second one. Which part of the request changed?',
    source: 'packages/bff-core/src/index.ts',
    questions: [
      {
        prompt: 'How did the second query get the programme for the same person?',
        choices: [
          'It called another endpoint',
          'It changed the learner ID',
          'It selected another field',
        ],
        correct: 2,
        explanation:
          'Both queries use the same profile and endpoint. Adding programme to the selection asks GraphQL to include that value.',
      },
      {
        prompt:
          'A new screen needs an email address. How can you check whether the current API already supports it?',
        choices: [
          'Look for email on LearnerProfile in the schema',
          'Check the HTTP status of a name lookup',
          'Look for a separate email server',
        ],
        correct: 0,
        explanation:
          'The schema defines what the client can request. LearnerProfile already exposes email, so you can try adding it to a query in the playground.',
      },
      {
        prompt:
          'The REST profile already includes a programme. Why can it still be absent from a successful GraphQL reply?',
        choices: [
          'The browser must make a second REST call',
          'The query only selected displayName',
          'GraphQL permits one field per request',
        ],
        correct: 1,
        explanation:
          'The backend can receive more fields than the browser requested. GraphQL uses the selection set to shape the reply, even when the service already has the extra data.',
      },
    ],
  },
  {
    id: 'trace',
    title: 'Follow a request across services',
    summary: 'Trace one browser request through three separate APIs.',
    minutes: 8,
    concept:
      'A backend for frontend (BFF) gathers data for a screen. Here, each top-level GraphQL field has a resolver, a function that gets its value. The three resolvers can contact separate REST APIs in parallel.',
    example:
      'One overview needs a profile, a module list and support cases. Each service answers its part of the question.',
    task: 'Run the overview and open its trace. At stage 13, count the outgoing calls and match each field to a service.',
    inspect:
      'Compare the request IDs at stages 13 and 15. With the optional gateway, stage 14 connects each incoming ID to its forwarded ID.',
    source: 'packages/bff-core/src/client.ts',
    questions: [
      {
        prompt: 'In a successful overview with no retries, how many REST services supply the data?',
        choices: ['Three', 'One', 'Four'],
        correct: 0,
        explanation:
          'Learner Context, Module Catalogue and Support Request each supply a result. The browser receives one combined GraphQL response.',
      },
      {
        prompt:
          'You have several HTTP requests from one overview. Which value links them across the lab?',
        choices: ['The HTTP status', 'The request ID', 'The correlation ID'],
        correct: 2,
        explanation:
          'Each HTTP exchange gets a request ID. A shared correlation ID lets you collect the exchanges belonging to the same operation.',
      },
      {
        prompt:
          'Three service calls each take 100 ms and start together. Why might the overview finish in about 120 ms?',
        choices: [
          'The BFF ignored two responses',
          'The calls overlapped',
          'The gateway always returns cached data',
        ],
        correct: 1,
        explanation:
          'Parallel calls can spend the same 100 ms waiting. The slowest call and the work around it determine the overall time.',
      },
    ],
  },
  {
    id: 'errors',
    title: 'Diagnose a failed lookup',
    summary: 'Tell an empty result from an error, even when both return 200.',
    minutes: 7,
    concept:
      'An HTTP status describes one exchange. GraphQL can process a query successfully while a particular field fails. Read the data and errors together to understand what the screen can safely show.',
    example:
      'A timetable can be blank because someone has no modules, or because the system could not find their record. Those situations need different messages.',
    task: 'Request modules for learner-003 and then learner-999. Before the second run, predict whether the HTTP status will change.',
    inspect:
      'Compare [] with null and look for NOT_FOUND. In the failed trace, follow the REST status at stage 15 through to the GraphQL response at stage 20.',
    source: 'packages/fictional-api-core/src/apis/module-catalogue.ts',
    questions: [
      {
        prompt: 'Which result supports showing “No modules yet” for a known learner?',
        choices: [
          'HTTP 200 alone',
          'An empty list with no field error',
          'A null field with NOT_FOUND',
        ],
        correct: 1,
        explanation:
          'An empty list means the lookup succeeded with zero items. A missing record produces a field error, even though the GraphQL HTTP status can still be 200.',
      },
      {
        prompt:
          'The profile loaded, but the modules field has a TIMEOUT error. What should the screen do?',
        choices: [
          'Show zero modules',
          'Hide the entire profile',
          'Keep the profile and offer a retry for modules',
        ],
        correct: 2,
        explanation:
          'The profile is still usable. A timeout leaves the module count unknown, so an explanation and a retry give the user a way forward.',
      },
      {
        prompt: 'The trace shows a REST 404 and a GraphQL HTTP 200. How can both be accurate?',
        choices: [
          'They describe different HTTP exchanges',
          'The missing record was created automatically',
          'The browser must have cached an old status',
        ],
        correct: 0,
        explanation:
          'The catalogue reported a missing record to the BFF. The BFF completed the GraphQL request and included the lookup failure in the response body.',
      },
    ],
  },
  {
    id: 'permissions',
    title: 'Explore access permissions',
    summary: 'Switch demo roles and see where a request gets refused.',
    minutes: 7,
    concept:
      'Authentication identifies the caller. Authorisation decides what that caller can do. In this simulation a scope grants permission for an action, and an assignment controls which records the adviser can access.',
    example:
      'Two advisers can both read profiles. Only one has learner-002 on their list of assigned records.',
    task: 'Read learner-002 as the adviser and then as the reader. Keep the query identical so the role is the only change.',
    inspect:
      'Find the reader’s two decisions at stage 9. Which check passed? Look at stage 13 to see whether a request left the BFF.',
    source: 'packages/bff-core/src/services.ts',
    questions: [
      {
        prompt: 'The reader has portal.read. Why does the learner-002 lookup return FORBIDDEN?',
        choices: [
          'The profile has no name',
          'The reader needs write permission',
          'The record is outside the reader’s assignments',
        ],
        correct: 2,
        explanation:
          'The read scope passes. The assignment check fails, so the BFF refuses this field before contacting the profile service.',
      },
      {
        prompt:
          'An assigned reader can view learner-001 but cannot create a support case. What should you check first?',
        choices: [
          'Whether the role has portal.write',
          'Whether the profile lookup used POST',
          'Whether the request had a correlation ID',
        ],
        correct: 0,
        explanation:
          'Creating a case requires the write scope. Assignment permits access to the record within the actions the adviser is allowed to perform.',
      },
      {
        prompt:
          'A reader requests learner-001 and learner-002 in separate fields of one query. What should the BFF return?',
        choices: [
          'Both profiles because the scope passed',
          'The permitted profile and a field error for the other',
          'An empty profile for each learner',
        ],
        correct: 1,
        explanation:
          'The BFF checks each field independently. The first lookup can succeed while the second returns null with FORBIDDEN.',
      },
    ],
  },
  {
    id: 'writes',
    title: 'Retry a write safely',
    summary: 'Send the same change twice and check for duplicates.',
    minutes: 8,
    concept:
      'A GraphQL mutation asks the server to change data. If the reply gets lost, the change may already have happened. An idempotency key identifies one intended change so the lab can recognise a repeat and return its saved result.',
    example:
      'You submit a support case, then the connection drops. Reusing the same key and details lets the service find the case it already created.',
    task: 'Run the mutation to create a fictional case in the local sandbox. Run it again with the same key and details while the server is still running.',
    inspect:
      'Compare requestId inside createSupportRequest in both replies. That value identifies the case. Each HTTP exchange also has its own separate request ID.',
    source: 'packages/fictional-api-core/src/apis/support-request.ts',
    questions: [
      {
        prompt: 'Which value should stay the same when the lab replays the original create result?',
        choices: [
          'The requestId inside the returned case',
          'The duration in milliseconds',
          'The HTTP request ID for each attempt',
        ],
        correct: 0,
        explanation:
          'The support service returns its saved copy of the original case. The HTTP attempts can have different IDs and timings while referring to the same case.',
      },
      {
        prompt:
          'A create request timed out. The user wants to try the same submission again. What should the client send to this service?',
        choices: [
          'A new key and the same details',
          'The original key and the same details',
          'The same key and a revised summary',
        ],
        correct: 1,
        explanation:
          'Reusing both the key and the details lets the service recognise the retry. A fresh key could create a duplicate if the original request succeeded.',
      },
      {
        prompt:
          'A second, different case accidentally uses the first case’s key. How does this lab handle it?',
        choices: [
          'It overwrites the first case',
          'It creates another case anyway',
          'It rejects the conflicting submission',
        ],
        correct: 2,
        explanation:
          'The service compares the submitted details with the saved ones. A mismatch returns REST 422, which the BFF translates to CONFLICT. A new case needs its own key.',
      },
    ],
  },
];
