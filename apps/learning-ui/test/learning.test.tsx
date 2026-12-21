import { afterEach, beforeEach, it, expect, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LearningApp } from '../src/learning/LearningApp';
import { Experiment } from '../src/learning/Experiment';
import {
  decode,
  questions,
  recordAnswer,
  revision,
  storageKey,
  useCourse,
} from '../src/learning/progress';
import { usePortal } from '../src/client';

beforeEach(() => {
  history.replaceState(null, '', '/');
  vi.stubGlobal('scrollTo', vi.fn());
  useCourse.getState().reset();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('opens the dashboard without starting a simulated portal request', async () => {
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  render(<LearningApp />);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Your first API request');
  expect(screen.getAllByRole('link').filter((a) => a.classList.contains('study-row'))).toHaveLength(
    6,
  );
  expect(screen.getByRole('link', { name: 'Sandbox' }).getAttribute('href')).toBe('/portal');
  expect(fetcher).not.toHaveBeenCalled();
});

it('requires evidence and a correct answer and saves only course progress', async () => {
  const user = userEvent.setup();
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async () =>
    Response.json({
      data: {
        learnerProfile: { displayName: 'Example Learner One', __typename: 'LearnerProfile' },
      },
    }),
  );
  vi.stubGlobal('fetch', fetcher);
  const { container } = render(<LearningApp />);
  await user.click(screen.getByRole('link', { name: 'Start lesson' }));
  expect(location.pathname).toBe('/learn/lesson/http');
  expect(screen.getByText(/unlock the question/)).toBeTruthy();
  const run = await screen.findByRole('button', { name: 'Run request' });
  await user.click(run);
  await screen.findByRole('button', { name: 'View trace' });
  expect(fetcher.mock.calls[0]?.[0]).toBe('/graphql');
  expect(usePortal.getState().activity).toHaveLength(0);
  const answer = async (i: number) => {
    await user.click(container.querySelectorAll('.study-choices button')[i]!);
    await user.click(screen.getByRole('button', { name: 'Check answer' }));
  };
  await answer(0);
  expect(useCourse.getState().data.completed).toEqual([]);
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  await answer(1);
  const saved = localStorage.getItem(storageKey);
  expect(decode(saved).completed).toEqual(['http']);
  expect(saved).not.toMatch(
    /Example Learner|learner-001|demo-adviser|Bearer|sessionKey|query |displayName/,
  );
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  expect(location.pathname).toBe('/learn/lesson/graphql');
  await user.click(screen.getByRole('link', { name: 'Learning path' }));
  expect(screen.getByText('17%')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Resume lesson' }).getAttribute('href')).toBe(
    '/learn/lesson/graphql',
  );
});
it('prioritises mistakes, then due cards, and spaces successful reviews', () => {
  const now = 12345,
    day = 86400000;
  const item = questions[4]!;
  let data = recordAnswer(decode(null), item.key, false, now);
  expect(revision(data, now)[0]).toBe(item);
  for (const days of [1, 3, 7, 14, 14]) {
    data = recordAnswer(data, item.key, true, now);
    expect(data.results[item.key]?.due).toEqual(now + day * days);
    expect(revision(data, now)[0]).not.toBe(item);
    expect(revision(data, now + day * days)[0]).toBe(item);
  }
  expect(recordAnswer(data, item.key, false, now).results[item.key]?.streak).toBe(0);
});
it('rejects corrupt and unrecognised saved progress, including unearned completions', () => {
  expect(decode('{')).toEqual(decode(null));
  const stored = decode(
    JSON.stringify({
      last: 'oops',
      experiments: ['bad', 'errors', 'errors'],
      completed: ['http', 'errors'],
      results: { 'http-0': { attempts: -1 }, unknown: 42 },
    }),
  );
  expect(stored).toEqual({
    reviewed: [],
    visited: [],
    experiments: ['errors'],
    completed: ['errors'],
    results: {},
  });
});
it('supports memory-only practice and resetting progress without touching other keys', () => {
  localStorage.setItem('other', 'keep');
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error('blocked');
  });
  useCourse.getState().run('trace');
  expect(useCourse.getState().temporary).toBe(true);
  expect(useCourse.getState().data.experiments).toEqual(['trace']);
  spy.mockRestore();
  useCourse.getState().reset();
  expect(useCourse.getState().data).toEqual(decode(null));
  expect(localStorage.getItem('other')).toBe('keep');
});

it('blocks free-form writes and invalid variables before sending', async () => {
  const user = userEvent.setup();
  const send = vi.fn();
  vi.stubGlobal('fetch', send);
  render(<Experiment />);
  const query = screen.getByLabelText('GraphQL query');
  await user.clear(query);
  await user.paste('mutation { openSession(learnerId:"learner-001"){status} }');
  await user.click(screen.getByRole('button', { name: 'Run request' }));
  expect(screen.getByRole('alert').textContent).toContain('read-only');
  await user.click(screen.getByRole('button', { name: 'Reset sample' }));
  await user.clear(screen.getByLabelText('JSON variables'));
  await user.paste('[]');
  await user.click(screen.getByRole('button', { name: 'Run request' }));
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('JSON object'));
  expect(send).not.toHaveBeenCalled();
});

it('keeps phase self-assessments separate from earned scores and allows only known phases', async () => {
  const user = userEvent.setup();
  render(<LearningApp />);
  await user.click(screen.getByRole('link', { name: /Explore all 18 phases/ }));
  const phase = await screen.findByRole('checkbox', { name: 'Reviewed phase 15' });
  await user.click(phase);
  expect(decode(localStorage.getItem(storageKey)).reviewed).toEqual([15]);
  expect(useCourse.getState().data.completed).toEqual([]);
  expect(decode(JSON.stringify({ reviewed: [15, 15, '1', -1, 18, 19] })).reviewed).toEqual([
    15, 18,
  ]);
  await user.click(phase);
  expect(decode(localStorage.getItem(storageKey)).reviewed).toEqual([]);
});
