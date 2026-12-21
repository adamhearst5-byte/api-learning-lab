import { webcrypto } from 'node:crypto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Workshop } from '../src/learning/identity/workshop';
import { IdentityLab } from '../src/learning/IdentityLab';

beforeEach(() => {
  vi.stubGlobal('crypto', webcrypto);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('binds a one-use code to its verifier and expires pending codes', async () => {
  const model = new Workshop();
  await model.begin('reader');
  expect(await model.exchange(false)).toBe('mismatch');
  expect(await model.exchange()).toBe('missing');
  await model.begin('reader');
  model.advance(30);
  expect(await model.exchange()).toBe('expired');
  await model.begin('reader');
  expect(await Promise.all([model.exchange(), model.exchange()])).toEqual(['signed-in', 'missing']);
  expect(JSON.stringify(model)).toBe('{}');
});

it('checks the issuer, signature, audience, time window and retired key before permissions', async () => {
  const model = new Workshop();
  for (const fault of [
    'missing',
    'id',
    'issuer',
    'signature',
    'audience',
    'expired',
    'early',
    'retired',
  ] as const) {
    expect(await model.check('reader', 'learner-002', 'write', fault)).toEqual({
      status: 401,
      decision: fault === 'id' ? 'audience' : fault,
    });
  }
  expect(await model.check('adviser', 'learner-002', 'write', 'valid')).toEqual({
    status: 200,
    decision: 'accepted',
  });
  expect(await model.check('reader', 'learner-001', 'write', 'valid')).toEqual({
    status: 403,
    decision: 'scope',
  });
  expect(await model.check('reader', 'learner-002', 'read', 'valid')).toEqual({
    status: 403,
    decision: 'assignment',
  });
  expect(await model.check('reader', 'learner-001', 'read', 'valid')).toEqual({
    status: 200,
    decision: 'accepted',
  });
});

it('shares acquisition per audience and scope, renews early and handles expiry', async () => {
  const model = new Workshop();
  expect(await model.parallel('modules')).toMatchObject({
    issued: 1,
    calls: 2,
    decisions: ['acquired', 'shared'],
  });
  expect(await model.parallel('modules', 54)).toMatchObject({
    issued: 0,
    calls: 2,
    decisions: ['reused', 'reused'],
  });
  expect(await model.parallel('modules', 1)).toMatchObject({
    issued: 1,
    calls: 2,
    decisions: ['renewed', 'shared'],
  });
  expect(await model.parallel('cases')).toMatchObject({ issued: 1, calls: 2 });
  expect(await model.parallel('create')).toMatchObject({ issued: 1, calls: 2 });
  expect(await model.parallel('modules', 61)).toMatchObject({ issued: 1, calls: 2 });
});

it('requires user interaction for consent, clears accounts and keeps all work local', async () => {
  const network = vi.fn();
  vi.stubGlobal('fetch', network);
  const user = userEvent.setup();
  render(<IdentityLab />);
  const click = (name: string) => user.click(screen.getByRole('button', { name }));
  await click('4. Rehearse MSAL');
  await click('Simulate sign-in');
  await screen.findByText('Signed in');
  await click('Acquire silently');
  await screen.findByText('Cache hit');
  await click('Expire and renew');
  await screen.findByText('Renewed silently');
  await click('Require interaction');
  await screen.findByText('Interaction required');
  expect(screen.queryByRole('button', { name: 'Acquire silently' })).toBeNull();
  await click('Simulate popup');
  await screen.findByText('Interaction complete');
  await click('Sign out');
  await screen.findByText('Signed out');
  await click('Simulate sign-in');
  await screen.findByText('Signed in');
  await user.selectOptions(screen.getByLabelText('Fictional account'), 'reader');
  expect(screen.queryByRole('button', { name: 'Acquire silently' })).toBeNull();
  expect(network).not.toHaveBeenCalled();
});
