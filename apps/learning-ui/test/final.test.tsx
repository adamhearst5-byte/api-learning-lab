import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { FinalLab } from '../src/learning/FinalLab';
import { contract, examples, rehearse, sample } from '../src/learning/final/progressCases';
import { assess, faults, incidents, replay, type Fault } from '../src/learning/final/incidents';
import { studyProgressSchema } from '@lab/validation';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const design = {
  ...contract,
  moduleId: 'module_id',
  percentComplete: 'percent_complete',
  lastActivityAt: 'last_activity_at',
  assignment: true,
  owner: true,
  validate: true,
};

it('rehearses all scenarios against the shared contract and distinguishes a wrong record from invalid shape', () => {
  const [normal, empty, denied, bad, mismatch, nullable] = examples;
  expect(examples.every((ex) => rehearse(design, ex).passed)).toBe(true);
  expect(rehearse(design, normal).preview).toMatchObject([
    { percentComplete: 65 },
    { percentComplete: 20 },
    { percentComplete: 100 },
  ]);
  expect(rehearse(design, empty).actual).toBe('Empty list');
  expect(rehearse(design, denied)).toMatchObject({ reads: 0, actual: 'FORBIDDEN' });
  expect(studyProgressSchema.safeParse(sample(bad)).success).toBe(false);
  expect(studyProgressSchema.safeParse(sample(mismatch)).success).toBe(true);
  expect(rehearse(design, nullable).preview).toMatchObject([
    {},
    { lastActivityAt: null, percentComplete: 0 },
  ]);
  for (const [field, example] of [
    ['assignment', denied],
    ['owner', mismatch],
    ['validate', bad],
  ] as const) {
    expect(rehearse({ ...design, [field]: false }, example).passed).toBe(false);
  }
  for (const field of [
    'audience',
    'scope',
    'path',
    'moduleId',
    'percentComplete',
    'lastActivityAt',
  ]) {
    expect(rehearse({ ...design, [field]: '' }, normal).passed).toBe(false);
  }
});

const expected: Record<Fault, string> = {
  mapping: '20 credits',
  access: 'FORBIDDEN',
  schema: 'INVALID_RESPONSE',
  empty: 'Empty state',
};
it('only accepts a genuine failing-then-passing regression and the first faulty consumer stage', () => {
  for (const f of faults) {
    const correct = {
      stage: String(incidents[f].stage),
      patch: f,
      fixture: f,
      outcome: expected[f],
      reads: f === 'access' ? '0' : '1',
    };
    const proof = assess(f, correct);
    expect(proof).toMatchObject({
      passed: true,
      passingAfter: true,
      failingBefore: true,
      suite: 4,
    });
    expect(proof.before.trace).not.toMatch(/learner-\d|Bearer|token|adviser|@/i);
    const wrong = faults.find((other) => other !== f)!;
    expect(assess(f, { ...correct, patch: wrong }).passed).toBe(false);
    expect(assess(f, { ...correct, stage: '04' }).passed).toBe(false);
    expect(assess(f, { ...correct, fixture: wrong }).passed).toBe(false);
    expect(assess(f, { ...correct, outcome: replay(f, f).outcome }).passed).toBe(false);
    expect(assess(f, { ...correct, reads: '2' }).passed).toBe(false);
  }
});

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }));
}
function set(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

it('applies learner choices in memory and discards stale results on edits', () => {
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  render(<FinalLab />);
  click('Run six checks');
  expect(screen.getByText('0 of 6 checks passed')).toBeTruthy();
  set('Route template', contract.path);
  expect(screen.queryByRole('status')).toBeNull();
  set('Application audience', contract.audience);
  set('Application scope', contract.scope);
  for (const key of ['moduleId', 'percentComplete', 'lastActivityAt'] as const)
    set(key, design[key]);
  for (const input of screen.getAllByRole('checkbox')) fireEvent.click(input);
  click('Run six checks');
  expect(screen.getByText('6 of 6 checks passed')).toBeTruthy();
  click('Start final assessment');
  expect(screen.getByText(/Incident 1 of 4/)).toBeTruthy();
  expect(fetcher).not.toHaveBeenCalled();
});

it('assesses all four incidents, excludes notes from exported evidence and revisits first-attempt misses', () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  render(<FinalLab />);
  click(/18 · Final assessment/);
  const seen = new Set();
  let revision = '';
  for (const number of [1, 2, 3, 4]) {
    const fault = faults.find((f) => screen.queryByText(incidents[f].ticket))!;
    seen.add(fault);
    const scenario = incidents[fault];
    expect(screen.queryByText(scenario.reason)).toBeNull();
    set('First faulty consumer stage', String(scenario.stage).padStart(2, '0'));
    set('Explain your evidence in one sentence', 'Only my own notes.');
    set('Minimal change', fault);
    set('Test fixture', fault);
    set('Expected result', expected[fault]);
    set('Expected REST reads', fault === 'access' ? '0' : '1');
    if (number === 1) {
      revision = scenario.task;
      click('Copy redacted trace');
      expect(writeText.mock.calls[0]?.[0]).toContain('POST /graphql');
      expect(writeText.mock.calls[0]?.[0]).not.toContain('Only my own notes.');
      set('First faulty consumer stage', '04');
      click('Run regression test');
      expect(screen.getByText('Review your evidence')).toBeTruthy();
      click('Revise submission');
      set('First faulty consumer stage', String(scenario.stage).padStart(2, '0'));
    }
    click('Run regression test');
    expect(screen.getByText('Regression proved')).toBeTruthy();
    click(number === 4 ? 'See revision plan' : 'Next incident');
  }
  expect(seen.size).toBe(4);
  expect(screen.getByText(/You passed 3 of 4/)).toBeTruthy();
  expect(screen.getByText(revision)).toBeTruthy();
});
