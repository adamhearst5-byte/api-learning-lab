import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { FaultLab } from '../src/learning/FaultLab';
import { scenarios } from '../src/learning/faults/cases';
import { contract, replay, latency } from '../src/learning/faults/service';
import { checkScenario } from '../src/learning/faults/model';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it.each(scenarios)(
  '$id has an observable prediction and exactly one reproducible fix',
  async (item) => {
    const observation = await item.trials[0]!.run();
    expect(item.choices).toContain(observation[item.observe]);
    expect(Object.keys(observation)).toEqual(expect.arrayContaining(Object.keys(item.target)));
    expect(await checkScenario(item)).toBe(true);
  },
);

it('keeps practice separate from regression checks and resets evidence on navigation', async () => {
  const network = vi.fn();
  vi.stubGlobal('fetch', network);
  const user = userEvent.setup();
  render(<FaultLab />);
  const click = (name: string) => user.click(screen.getByRole('button', { name }));
  await click('Run suite');
  expect(await screen.findByText('14 of 14 regression checks passed')).toBeTruthy();
  expect(screen.getByText('0 of 14 solved this visit')).toBeTruthy();
  await click('0');
  await click('Run simulation');
  expect(await screen.findByText('Check the original result.')).toBeTruthy();
  await click('Keep all three panels silent');
  expect(await screen.findByText('Prompts · observed 0, expected 1.')).toBeTruthy();
  expect(screen.getByText('0 of 14 solved this visit')).toBeTruthy();
  await click('Share one user-initiated recovery');
  expect(await screen.findByText('All goals met.')).toBeTruthy();
  await click('Next case');
  expect(screen.getByText('1 of 14 solved this visit')).toBeTruthy();
  expect(screen.queryByRole('table')).toBeNull();
  expect(screen.getByRole('button', { name: 'Run simulation' }).hasAttribute('disabled')).toBe(
    true,
  );
  expect(network).not.toHaveBeenCalled();
});

it('distinguishes schema validation from a malformed downstream field', async () => {
  expect(await contract('query')).toMatchObject({
    'REST calls': 0,
    Outcome: 'GRAPHQL_VALIDATION_FAILED',
  });
  expect(await contract('type')).toMatchObject({ 'REST calls': 1, Outcome: 'INVALID_RESPONSE' });
});

it('keeps a changed retry from writing a second record', async () => {
  expect(await replay('changed')).toMatchObject({
    'Second HTTP': 422,
    Second: 'CONFLICT',
    'Records added': 1,
    Replayed: 'No',
  });
});

it('enforces the virtual deadline without retrying a late response', async () => {
  expect(await latency(3500)).toMatchObject({
    'Elapsed (ms)': 3000,
    Outcome: 'TIMEOUT',
    'REST attempts': 1,
  });
});
