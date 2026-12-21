import { fixtures } from '@lab/fixtures';
import { studyProgressSchema, type StudyProgressItemTransport } from '@lab/validation';

// Offline samples only. Nothing in this rehearsal talks to the BFF or modifies its schema.
export const contract = {
  path: '/learners/:learnerId/progress',
  audience: 'study-progress-api',
  scope: 'study-progress.read',
};
export const fields: (keyof StudyProgressItemTransport)[] = [
  'assessments_submitted',
  'module_id',
  'last_activity_at',
  'percent_complete',
  'assessments_total',
];
export const blankPlan = {
  path: '',
  audience: '',
  scope: '',
  assignment: false,
  validate: false,
  owner: false,
  moduleId: '',
  percentComplete: '',
  lastActivityAt: '',
};
export type Plan = typeof blankPlan;
export const examples = [
  { name: 'Enrolled', id: 'learner-001', expected: '3 rows' },
  { name: 'No enrolments', id: 'learner-003', expected: 'Empty list' },
  { name: 'Unassigned reader', id: 'learner-002', expected: 'FORBIDDEN' },
  { name: 'Impossible count', id: 'learner-001', expected: 'INVALID_RESPONSE' },
  { name: 'Wrong record', id: 'learner-001', expected: 'INVALID_RESPONSE' },
  { name: 'No activity yet', id: 'learner-002', expected: '2 rows' },
] as const;
export type Scenario = (typeof examples)[number];

export function sample({ name, id }: Scenario) {
  const items = fixtures.progressByLearner[id]!.map((row) => ({ ...row }));
  if (name === 'Impossible count')
    items[0]!.assessments_submitted = items[0]!.assessments_total + 1;
  return { learner_id: name === 'Wrong record' ? 'learner-003' : id, items };
}
export function rehearse(plan: Plan, scenario: Scenario) {
  const { name, expected } = scenario;
  const denied = name === 'Unassigned reader';
  function report(actual: string, reads: number, message: string, preview?: unknown) {
    const passed = actual === expected && reads === (denied ? 0 : 1);
    return { name, expected, actual, reads, passed, message, preview };
  }
  if (denied && plan.assignment)
    return report(
      'FORBIDDEN',
      0,
      'The reader has the scope but lacks this assignment. No REST call left the BFF.',
    );
  if (denied)
    return report(
      'Disallowed read',
      1,
      'This request would leave the BFF. Check the assignment before calling the service.',
    );
  if (plan.audience.trim() !== contract.audience)
    return report(
      'HTTP 401',
      1,
      'The simulated grant names a different recipient. Check the API audience.',
    );
  if (plan.path.trim() !== contract.path)
    return report(
      'HTTP 404',
      1,
      'Check the exact route template, including the learner parameter.',
    );
  if (plan.scope.trim() !== contract.scope)
    return report(
      'HTTP 403',
      1,
      'The REST service expects its own application scope for this read.',
    );
  const body = sample(scenario);
  const parsed = studyProgressSchema.safeParse(body);
  if (!parsed.success) {
    return plan.validate
      ? report(
          'INVALID_RESPONSE',
          1,
          'The contract catches a submitted count above the total. Keep other fields on screen.',
        )
      : report(
          'Invalid data accepted',
          1,
          'Run the schema check before mapping. Compare the two assessment counts.',
        );
  }
  if (parsed.data.learner_id !== scenario.id) {
    return plan.owner
      ? report(
          'INVALID_RESPONSE',
          1,
          'The ID is well formed but belongs to another record. Reject the whole field.',
        )
      : report(
          'Mismatched ID accepted',
          1,
          'A valid shape can describe the wrong learner. Match the returned ID to the requested one.',
        );
  }
  if (!parsed.data.items.length)
    return report(
      'Empty list',
      1,
      'An empty array is a successful answer. Display an empty state.',
    );
  // Constrain mapping to the five known transport fields. The exercise never executes entered text.
  const preview = parsed.data.items.map((item) => {
    const pick = (key: string) => {
      const field = fields.find((f) => f === key);
      return field && item[field];
    };
    return {
      moduleId: pick(plan.moduleId),
      percentComplete: pick(plan.percentComplete),
      lastActivityAt: pick(plan.lastActivityAt),
    };
  });
  const issue = preview.some((item, index) => {
    const row = parsed.data.items[index]!;
    return (
      item.moduleId !== row.module_id ||
      item.percentComplete !== row.percent_complete ||
      item.lastActivityAt !== row.last_activity_at
    );
  });
  return issue
    ? report(
        'Mapping mismatch',
        1,
        'Check each output against the raw row. A percentage can differ from the number of submitted assessments.',
        preview,
      )
    : report(
        preview.length + ' rows',
        1,
        'Mapping preserved the module, percentage and activity time. A null time means no recorded activity.',
        preview,
      );
}
