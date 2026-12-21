import { fixtures } from '@lab/fixtures';
import { moduleListSchema } from '@lab/validation';

// Assessment uses the catalogue, independently of the Study Progress rehearsal.
export const incidents = {
  access: {
    stage: 9,
    fixture: 'Unassigned reader',
    patch: 'Check assignment before the service call',
    ticket:
      'A reader sees modules for a learner outside their caseload. The screen should refuse that lookup without contacting the catalogue.',
    reason:
      'The read scope passed. The first incorrect decision was to continue without checking the assignment. The catalogue only sees the application grant.',
    review: '/learn/lesson/permissions',
    task: 'Compare the two demo roles at stage 9. Explain why the denied lookup makes zero REST calls.',
  },
  schema: {
    stage: 17,
    fixture: 'Negative credits',
    patch: 'Validate the entire catalogue response',
    ticket:
      'A catalogue change let a negative credit value reach the module card. The contract requires positive integers. Invalid data should produce INVALID_RESPONSE.',
    reason:
      'The provider sent a bad value in an HTTP 200 reply. The first faulty consumer decision was accepting that reply without checking the contract.',
    review: '/learn/tests',
    task: 'Run the missing learner test. Explain why checking just the HTTP status misses a broken response.',
  },
  mapping: {
    stage: 18,
    fixture: 'Enrolled learner',
    patch: 'Read credits from credit_value',
    ticket:
      'The module card shows the wrong number of credits. The catalogue publishes the correct value under credit_value. The portal expects that value unchanged.',
    reason:
      'The REST data passed the schema. The mapper put the study level in the credits field. A test of the field type alone would miss this.',
    review: '/learn/lesson/graphql',
    task: 'Compare the two field selections. Identify the value of each requested property in the body.',
  },
  empty: {
    stage: 22,
    fixture: 'No enrolments',
    patch: 'Show an empty list as a valid result',
    ticket:
      'A learner with no enrolments sees an outage message. The portal should display an empty list when the lookup succeeds.',
    reason:
      'The API returned a valid empty array and no GraphQL error. Rendering an outage for zero rows is the first faulty decision.',
    review: '/learn/lesson/errors',
    task: 'Compare an empty list and a missing record. Describe the screen you would show for each.',
  },
};
export type Fault = keyof typeof incidents;
export const faults = Object.keys(incidents) as Fault[];
export const outcomes = [
  '20 credits',
  '4 credits',
  'Empty state',
  'FORBIDDEN',
  'INVALID_RESPONSE',
  'Outage',
  '−1 credits',
] as const;

// These are simulated, allowlisted observations. Never include any free text from the learner.
export function replay(fault: Fault, fixture: Fault, patch?: Fault) {
  const broken = (step: Fault) => fault === step && patch !== step;
  const denied = fixture === 'access';
  const id = denied ? 'learner-002' : fixture === 'empty' ? 'learner-003' : 'learner-001';
  const items = fixtures.modulesByLearner[id]!.map((item) => ({ ...item }));
  if (fixture === 'schema') items[0]!.credit_value = -1;
  const lines = ['04  POST /graphql', '07  Query validated'];
  function finish(outcome: string, reads: number) {
    return { outcome, reads, trace: lines.join('\n') };
  }
  if (denied && !broken('access')) {
    lines.push('09  Read scope accepted · assignment denied', '19  HTTP 200 · FORBIDDEN');
    return finish('FORBIDDEN', 0);
  }
  lines.push(
    '09  Read scope accepted · ' +
      (broken('access') ? 'assignment skipped' : 'assignment accepted'),
    '13  GET /learners/:id/modules',
    '15  REST 200 · ' +
      (items.length
        ? 'first row level=' + items[0]!.level + ' credit_value=' + items[0]!.credit_value
        : '0 items'),
  );
  if (!broken('schema') && !moduleListSchema.safeParse({ learner_id: id, items }).success) {
    lines.push('17  Contract rejected', '19  HTTP 200 · INVALID_RESPONSE');
    return finish('INVALID_RESPONSE', 1);
  }
  lines.push('17  Contract ' + (broken('schema') ? 'unchecked' : 'accepted'));
  const credits = items.map((item) => (broken('mapping') ? item.level : item.credit_value));
  lines.push(
    '18  ' + (credits.length ? 'first row credits=' + credits[0] : '0 rows'),
    '19  HTTP 200 · no field errors',
  );
  const view = credits.length
    ? String(credits[0]).replace('-', '−') + ' credits'
    : broken('empty')
      ? 'Outage'
      : 'Empty state';
  lines.push('22  ' + view);
  return finish(view, 1);
}

const expected: Record<Fault, { outcome: string; reads: number }> = {
  access: { outcome: 'FORBIDDEN', reads: 0 },
  schema: { outcome: 'INVALID_RESPONSE', reads: 1 },
  mapping: { outcome: '20 credits', reads: 1 },
  empty: { outcome: 'Empty state', reads: 1 },
};
export interface Submission {
  stage: string;
  patch: Fault;
  fixture: Fault;
  outcome: string;
  reads: string;
}
export function assess(fault: Fault, answer: Submission) {
  const before = replay(fault, answer.fixture);
  const after = replay(fault, answer.fixture, answer.patch);
  const matches = (actual: typeof before, want: { outcome: string; reads: number }) =>
    actual.outcome === want.outcome && actual.reads === want.reads;
  const want = { outcome: answer.outcome, reads: Number(answer.reads) };
  const diagnosis = Number(answer.stage) === incidents[fault].stage;
  const failingBefore = !matches(before, want);
  const passingAfter = matches(after, want);
  const suite = faults.filter((key) =>
    matches(replay(fault, key, answer.patch), expected[key]),
  ).length;
  return {
    diagnosis,
    before,
    after,
    failingBefore,
    passingAfter,
    suite,
    passed: diagnosis && failingBefore && passingAfter && suite === faults.length,
  };
}
