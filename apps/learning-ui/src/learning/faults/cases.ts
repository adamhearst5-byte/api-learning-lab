import { entryFaults, environment } from './entry';
import type { Fault } from './model';
import { permission, partial, idle, latency, quota, contract, replay, conflict } from './service';

export const scenarios: Fault[] = [
  ...entryFaults,
  {
    id: 'permissions',
    area: 'GraphQL',
    title: 'One operation is denied',
    symptom:
      'The caller has the read scope. GraphQL accepts the query, then the resolver checks an unassigned learner.',
    question: 'Which HTTP status will reach the browser?',
    observe: 'HTTP',
    choices: [401, 403, 200],
    initial: { HTTP: 200, Code: 'FORBIDDEN', Layer: 'Record assignment' },
    target: { HTTP: 200, Code: 'None', 'REST calls': 1 },
    trials: [
      { label: 'Unassigned record', run: () => permission('assignment') },
      { label: 'Use an assigned record', run: () => permission('allowed') },
      { label: 'Remove read scope', run: () => permission('scope') },
      { label: 'Deny the route at the gateway', run: () => permission('edge') },
    ],
    explanation:
      'A field denial can be part of a valid GraphQL response. An inbound policy can instead reject the whole request with HTTP 403 before execution.',
    tryNext:
      'Compare scope and record denial. Then look for the HTTP status change when the gateway blocks execution.',
  },
  {
    id: 'partial',
    area: 'GraphQL',
    title: 'HTTP 200, incomplete screen',
    symptom:
      'The profile succeeds, modules time out and support is unavailable. The screen discards data on any error and only shows the first error path.',
    question: 'How many errors will the user see?',
    observe: 'Errors shown',
    choices: [0, 1, 2],
    initial: { HTTP: 200, 'Errors shown': 1, Profile: 'Hidden' },
    target: { Profile: 'Visible', 'Errors shown': 2, Reference: 'practice-08' },
    trials: [
      { label: 'Discard partial data', run: () => partial('discard') },
      { label: 'Keep data with the first error only', run: () => partial('first') },
      { label: 'Keep data, all error paths and a reference', run: () => partial('all') },
    ],
    explanation:
      'The two service failures remain. A useful recovery screen keeps the working panel visible and names both failed fields. One reference connects them to the same action.',
    tryNext:
      'Count the errors again after keeping the profile. Is that enough information to diagnose both panels?',
  },
  {
    id: 'idle',
    area: 'Resilience',
    title: 'Reads fail after a break',
    symptom:
      'Two module reads start together after 61 seconds. A broken cache returns the original 60-second grant even when asked for a replacement. Each rejected read retries once.',
    question: 'How many REST calls will the two reads generate?',
    observe: 'REST calls',
    choices: [1, 2, 4],
    initial: { Renewals: 0, 'REST calls': 4 },
    target: { Renewals: 1, 'REST calls': 2, Outcome: 'OK + OK' },
    trials: [
      { label: 'Always serve the stale grant', run: () => idle('stale') },
      { label: 'Share one pending renewal', run: () => idle('shared') },
      { label: 'Renew separately in each panel', run: () => idle('separate') },
    ],
    explanation:
      'The shared grant cache renews early and shares pending work for one audience and scope. Two independent acquisitions can both succeed while wasting a request.',
    tryNext:
      'Compare successful reads with separate caches. Count grant renewals independently from catalogue calls.',
  },
  {
    id: 'slow',
    area: 'Resilience',
    title: 'The response arrives too late',
    symptom:
      'The catalogue stub needs 4,400 ms. The BFF client gives this request a three-second budget. The exercise uses a virtual clock.',
    question: 'When does this simulated transport stop waiting?',
    observe: 'Elapsed (ms)',
    choices: [3000, 4400, 7400],
    initial: { Outcome: 'TIMEOUT', 'Elapsed (ms)': 3000 },
    target: { Outcome: 'OK', 'REST attempts': 1 },
    trials: [
      { label: '4,400 ms response', run: () => latency(4400) },
      { label: '3,500 ms response', run: () => latency(3500) },
      { label: '500 ms response', run: () => latency(500) },
    ],
    explanation:
      'The transport receives the remaining budget. A quicker response still fails if it arrives beyond the deadline. A timeout alone cannot tell you whether a write happened.',
    tryNext:
      'Check that both slow responses stop at the same budget and that a timeout does not trigger another request.',
  },
  {
    id: 'quota',
    area: 'Resilience',
    title: 'A write hits HTTP 429',
    symptom:
      'The downstream gateway returns 429 with Retry-After set to 12 seconds. A broken caller immediately submits the mutation again.',
    question: 'How many write attempts reach the gateway?',
    observe: 'Write attempts',
    choices: [0, 1, 2],
    initial: { 'Gateway HTTP': 429, 'Write attempts': 2 },
    target: {
      Code: 'RATE_LIMITED',
      'Retry-After (s)': 12,
      'Write attempts': 1,
      'Next action': 'Wait for user after 12 s',
    },
    trials: [
      { label: 'Resubmit immediately', run: () => quota('immediate') },
      { label: 'Show a wait time and leave retry to the user', run: () => quota('wait') },
      { label: 'Stop and hide retry advice', run: () => quota('one') },
    ],
    explanation:
      'A safe response handles the quota rejection without automatic write retries. Preserve the server’s retry advice so the user can decide what to do.',
    tryNext:
      'The upstream quota still applies. Can the caller behave correctly even while the service refuses the write?',
  },
  {
    id: 'duplicate',
    area: 'Writes',
    title: 'A retry creates two cases',
    symptom:
      'The first create succeeded but its reply was lost. The same message is submitted a second time with a fresh operation key.',
    question: 'How many records will these two submissions create?',
    observe: 'Records added',
    choices: [0, 1, 2],
    initial: { 'Records added': 2, Replayed: 'No' },
    target: { 'Records added': 1, Replayed: 'Yes', 'Second HTTP': 201 },
    trials: [
      { label: 'Repeat with a fresh key', run: () => replay('new') },
      { label: 'Reuse the key with different content', run: () => replay('changed') },
      { label: 'Repeat the exact operation with its original key', run: () => replay('repeat') },
    ],
    explanation:
      'A retry of one logical operation keeps its idempotency key and original body. This API returns the same case ID on an identical replay. A changed body with that key gets REST 422 and maps to CONFLICT.',
    tryNext:
      'Compare the two returned IDs. A second HTTP 201 alone cannot tell you whether a duplicate exists.',
  },
  {
    id: 'conflict',
    area: 'Writes',
    title: 'Editing a closed case',
    symptom:
      'A stale editor submits a PATCH even though the service reports the case is closed. The API refuses edits in this state.',
    question: 'Which HTTP code does this REST handler return?',
    observe: 'PATCH status',
    choices: [400, 409, 429],
    initial: { 'PATCH status': 409, Outcome: 'support_request_closed' },
    target: { 'Write attempts': 0, Outcome: 'Explain closure' },
    trials: [
      { label: 'Submit an edit', run: () => conflict('edit') },
      { label: 'Read current status and stop on closure', run: () => conflict('check') },
      { label: 'Reword the edit', run: () => conflict('wording') },
    ],
    explanation:
      'The current state conflicts with the proposed change. Explain that the case has closed. The server must still enforce this rule in case the record changes during editing.',
    tryNext:
      'Compare this 409 with the previous exercise’s key conflict. Which layer stopped the request in each case?',
  },
  {
    id: 'contract',
    area: 'GraphQL',
    title: 'The credits field disappears',
    symptom:
      'A REST fixture now sends credits. The API client still expects a numeric credit_value. The GraphQL operation correctly asks for credits.',
    question: 'Which outcome will the current BFF produce?',
    observe: 'Outcome',
    choices: ['GRAPHQL_VALIDATION_FAILED', 'INVALID_RESPONSE', 'OK'],
    initial: { 'REST calls': 1, Outcome: 'INVALID_RESPONSE' },
    target: { Outcome: 'OK', 'Mapped credits': 20 },
    trials: [
      { label: 'Renamed REST property', run: () => contract('drift') },
      { label: 'Ask GraphQL for credit_value', run: () => contract('query') },
      { label: 'Restore the numeric REST field', run: () => contract('valid') },
      { label: 'Send credit_value as text', run: () => contract('type') },
    ],
    explanation:
      'GraphQL validates its field names before calling REST. A successful HTTP reply can still fail the Zod contract. Only a valid DTO reaches the mapper that produces credits.',
    tryNext:
      'Switch to the invalid query and count REST calls. Change the fixture to text and see why restoring only the name is insufficient.',
  },
  environment,
];
