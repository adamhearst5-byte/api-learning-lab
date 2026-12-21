import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OpsLab } from '../src/learning/OpsLab';
import { initial, logs, operate, probes, type Monitor } from '../src/learning/ops/model';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('changes only the downstream route and preserves the single browser entry point', () => {
  for (const route of ['gateway', 'direct', 'stub'] as const) {
    const state = operate({ ...initial, route }, { type: 'run' });
    const services = state.recent[0]!.events.map((e) => e.service);
    expect(services.slice(-3)).toEqual(['BFF', 'Inbound gateway', 'Nginx']);
    expect(services.includes('Outbound gateway')).toBe(route === 'gateway');
    expect(services.includes('Catalogue')).toBe(route !== 'stub');
    expect(services.includes('Fixture')).toBe(route === 'stub');
    expect(state.elapsed).toBe(state.recent[0]!.events.at(-1)!.durationMs);
  }
});

it('distinguishes field failure from readiness rejection and allows independent stub work', () => {
  const outage = operate(initial, { type: 'outage' });
  expect(probes(outage)).toMatchObject({ alive: true, ready: false });
  expect(outage.recent[0]!.events.at(-1)?.status).toBe(200);
  expect(logs(outage.recent[0]!)).toContain('SERVICE_UNAVAILABLE');
  const second = operate(outage, { type: 'run' });
  expect(second.recent[0]!.events).toEqual([{ service: 'Nginx', status: 503, durationMs: 1 }]);
  expect(second.failures).toBe(2);
  const stub = operate(second, { type: 'route', route: 'stub' });
  expect(probes(stub).ready).toBe(true);
  expect(operate(stub, { type: 'run' }).failures).toBe(2);
  expect(probes(operate(second, { type: 'recover' })).ready).toBe(true);
});

it('drains held work once, declines new work, then stops and restarts', () => {
  const held = operate(initial, { type: 'hold' });
  const draining = operate(held, { type: 'stop' });
  expect(probes(draining)).toMatchObject({ alive: true, ready: false });
  const declined = operate(draining, { type: 'run' });
  const finished = operate(declined, { type: 'release' });
  expect(finished.recent.map((r) => [r.id, r.result])).toEqual([
    [1, 'OK'],
    [2, 'NOT_READY'],
  ]);
  expect(finished.completed).toBe(2);
  expect(operate(finished, { type: 'release' })).toBe(finished);
  expect(probes(finished).alive).toBe(false);
  expect(probes(operate(finished, { type: 'start' })).ready).toBe(true);
});

it('limits log retention and excludes unknown event fields', () => {
  let state: Monitor = initial;
  for (let i = 0; i < 8; i++) state = operate(state, { type: 'run' });
  expect(state.recent).toHaveLength(6);
  expect(state.completed).toBe(8);
  const record = state.recent[0]!;
  const events = record.events.map((e) => ({ ...e, headers: { private: 'fictional-marker' } }));
  const redacted = logs({ ...record, events });
  expect(redacted).not.toMatch(/headers|fictional-marker/);
  expect(redacted.split('\n').every((line) => JSON.parse(line).correlationId === 'lab-8')).toBe(
    true,
  );
});

it('checks each port and runs the release review without a network call', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  const user = userEvent.setup();
  render(<OpsLab />);
  const choose = screen.getByLabelText('From the browser');
  const click = async (name: string) => user.click(screen.getByRole('button', { name }));
  for (const [i, result] of [/Route available/, /HTTP 404/, /No connection/].entries()) {
    await user.selectOptions(choose, String(i));
    await click('Check route');
    expect(screen.getByText(result)).toBeTruthy();
  }
  await click('Run with outage');
  expect(screen.getByText('503 · Unready')).toBeTruthy();
  await click('Reset stack');
  expect(screen.getByText('200 · Ready')).toBeTruthy();
  for (const [i, accept] of [true, true, false, true, false, false, true].entries()) {
    await click(accept ? 'Approve' : 'Request changes');
    if (i < 6) await click('Next proposal');
  }
  expect(screen.getByText('6 of 7 correct.')).toBeTruthy();
  expect(screen.getByText(/Revisit record permissions/)).toBeTruthy();
  await click('Try review again');
  expect(screen.getByText(/1 of 7 · Record permissions/)).toBeTruthy();
  expect(fetch).not.toHaveBeenCalled();
});
