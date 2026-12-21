import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Portal } from '../src/Portal';
import { recordModuleView, portalClient, usePortal } from '../src/client';
import { LearnerOverviewDocument } from '../src/generated/portal';
import { Recovery } from '../src/common';

const profile = {
  __typename: 'LearnerProfile',
  learnerId: 'learner-001',
  displayName: 'Fictional learner',
  programme: 'Example course',
  yearOfStudy: 1,
  email: 'learner@study.example',
  status: 'active',
};
const data = { learnerProfile: profile, studyModules: [], studyProgress: [], supportRequests: [] };
const reply = (body: unknown) => Response.json(body);
beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  usePortal.getState().setRole('adviser');
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('sends an adviser grant and action ID to GraphQL, records safe metadata and reuses cached results', async () => {
  const send = vi.fn<typeof fetch>().mockImplementation(async () => reply({ data }));
  const client = portalClient('adviser', send);
  const query = { query: LearnerOverviewDocument, variables: { id: 'learner-001' } };
  await client.query(query);
  await client.query(query);
  expect(send).toHaveBeenCalledTimes(1);
  const [url, init] = send.mock.calls[0]!;
  expect(url).toBe('/graphql');
  const headers = new Headers(init?.headers);
  expect(headers.get('authorization')).toBe('Bearer demo-adviser');
  expect(headers.get('x-channel')).toBe('LEARNING_PORTAL');
  const id = headers.get('x-correlation-id');
  expect(id).toBeTruthy();
  const sessionKey = headers.get('x-lab-session');
  expect(sessionKey).toBeTruthy();
  expect(JSON.stringify(usePortal.getState())).not.toContain(sessionKey!);
  const history = usePortal.getState().activity;
  expect(history[0]).toMatchObject({ id, name: 'LearnerOverview', status: 200 });
  expect(JSON.stringify(history)).not.toMatch(/demo-adviser|learner@/);
  await client.query({ ...query, fetchPolicy: 'network-only' });
  expect(send).toHaveBeenCalledTimes(2);
  expect(usePortal.getState().activity[0]?.id).not.toBe(id);
});

it('shows loading then empty states and resets the account cache, activity and write controls', async () => {
  const send = vi
    .fn<typeof fetch>()
    .mockImplementationOnce(async () => reply({ data }))
    .mockImplementationOnce(async () =>
      reply({ data: { ...data, learnerProfile: { ...profile, displayName: 'Reader view' } } }),
    );
  vi.stubGlobal('fetch', send);
  render(<Portal />);
  expect(screen.getByRole('status').textContent).toMatch(/Loading/);
  await screen.findByText('Fictional learner');
  expect(screen.getByText('No modules for this learner.')).toBeTruthy();
  expect(screen.getByText('No study progress recorded yet.')).toBeTruthy();
  expect(screen.getByText('No support requests yet.')).toBeTruthy();
  expect(screen.getByText('New request')).toBeTruthy();
  const id = usePortal.getState().activity[0]?.id;
  await userEvent.selectOptions(screen.getByLabelText('Demo role'), 'reader');
  await screen.findByText('Reader view');
  expect(screen.queryByText('New request')).toBeNull();
  expect(screen.queryByText('Fictional learner')).toBeNull();
  expect(new Headers(send.mock.calls[1]?.[1]?.headers).get('authorization')).toBe(
    'Bearer demo-reader',
  );
  expect(usePortal.getState().activity).toHaveLength(1);
  expect(usePortal.getState().activity[0]?.id).not.toBe(id);
});

it('keeps usable fields visible and explains all errors with their correlation ID', async () => {
  vi.stubGlobal('fetch', async () =>
    reply({
      data: { ...data, studyModules: null, studyProgress: null, supportRequests: null },
      errors: ['studyModules', 'studyProgress', 'supportRequests'].map((key) => ({
        message: 'Unavailable',
        path: [key],
        extensions: { code: 'TIMEOUT', correlationId: 'action-123' },
      })),
    }),
  );
  render(<Portal />);
  await screen.findByText('Fictional learner');
  const alert = screen.getByRole('alert');
  expect(alert.textContent).toContain('studyModules');
  expect(alert.textContent).toContain('supportRequests');
  expect(alert.textContent).toContain('studyProgress');
  expect(screen.getByText(/Study progress unavailable/)).toBeTruthy();
  expect(screen.queryByText('No study progress recorded yet.')).toBeNull();
  expect(alert.textContent).toContain('action-123');
  expect(screen.queryByText('No modules for this learner.')).toBeNull();
});

it('allows an explicit retry after transport failure', async () => {
  const send = vi
    .fn()
    .mockRejectedValueOnce(new Error('private'))
    .mockImplementation(async () => reply({ data }));
  vi.stubGlobal('fetch', send);
  render(<Portal />);
  await screen.findByRole('alert');
  expect(screen.queryByText('private')).toBeNull();
  await userEvent.click(screen.getByText('Retry'));
  await screen.findByText('Fictional learner');
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
});

it('recovers one failed panel without losing its sibling', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  let broken = true;
  function Panel() {
    if (broken) throw new Error('test only');
    return <div>Fixed</div>;
  }
  render(
    <>
      <Recovery>
        <Panel />
      </Recovery>
      <div>Sibling</div>
    </>,
  );
  expect(screen.getByText('Sibling')).toBeTruthy();
  broken = false;
  await userEvent.click(screen.getByText('Try again'));
  expect(screen.getByText('Fixed')).toBeTruthy();
});

it('ignores late activity from an earlier account even after switching back', async () => {
  let finish!: (r: Response) => void;
  const response = new Promise<Response>((resolve) => {
    finish = resolve;
  });
  const old = portalClient('adviser', async () => response);
  const request = old.query({ query: LearnerOverviewDocument, variables: { id: 'learner-001' } });
  usePortal.getState().setRole('reader');
  usePortal.getState().setRole('adviser');
  const current = portalClient('adviser');
  finish(reply({ data }));
  await request;
  expect(current.cache.extract()).toEqual({});
  expect(usePortal.getState().activity).toHaveLength(0);
});

it('retains the key on an explicit create retry and replaces it after an edit', async () => {
  const keys: string[] = [];
  // jsdom exposes the dialog element without native modal methods.
  HTMLDialogElement.prototype.showModal ??= function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function () {
    this.open = false;
  };
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    if (body.operationName === 'LearnerOverview') return reply({ data });
    keys.push(body.variables.key);
    throw new Error('lost response');
  });
  render(<Portal />);
  const user = userEvent.setup();
  await user.click(await screen.findByText('New request'));
  await user.type(screen.getByLabelText('Summary'), 'Sample');
  const submit = async () => {
    await user.click(screen.getByText('Create request'));
    await screen.findByRole('alert');
  };
  await submit();
  expect(keys).toHaveLength(1);
  await submit();
  expect(keys[1]).toBe(keys[0]);
  await user.type(screen.getByLabelText('Summary'), ' revised');
  await submit();
  expect(keys).toHaveLength(3);
  expect(keys[2]).not.toBe(keys[1]);
});

function modal() {
  vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (
    this: HTMLDialogElement,
  ) {
    this.open = true;
  });
  vi.spyOn(HTMLDialogElement.prototype, 'close').mockImplementation(function (
    this: HTMLDialogElement,
  ) {
    this.open = false;
  });
}

it('merges session evidence, steps to a failure, and separates REST and GraphQL results', async () => {
  modal();
  const send = vi.fn<typeof fetch>().mockImplementation(async (url, options) => {
    if (url === '/graphql')
      return reply({ data, errors: [{ extensions: { code: 'FORBIDDEN' }, message: 'Denied' }] });
    const action = usePortal.getState().activity[0]!;
    expect(String(url)).toBe('/learning/traces/' + action.id);
    expect(new Headers(options?.headers).get('x-lab-session')).toBe(
      new Headers(send.mock.calls[0]?.[1]?.headers).get('x-lab-session'),
    );
    const requestId = crypto.randomUUID();
    const { event } = await import('@lab/request-tracing');
    return reply({
      events: [
        event(action.id, 13, {
          requestId,
          target: 'module-catalogue-api',
          method: 'GET',
          path: '/learners/learner-001/modules',
        }),
        event(action.id, 15, { requestId, statusCode: 403, errorCode: 'insufficient_scope' }),
        event(action.id, 18, { operation: 'studyModules', errorCode: 'FORBIDDEN' }),
      ],
      truncated: false,
    });
  });
  vi.stubGlobal('fetch', send);
  render(<Portal />);
  await screen.findByText('Fictional learner');
  await userEvent.click(screen.getByRole('button', { name: 'API activity' }));
  await userEvent.click(await screen.findByRole('button', { name: 'First failure · 15' }));
  expect(screen.getByText(/Stage 15 of 22/)).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: 'Next stage' }));
  expect(screen.getByText(/Direct routing bypassed/)).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: 'HTTP inspector' }));
  expect(screen.getByText(/GraphQL errors · studyModules FORBIDDEN/)).toBeTruthy();
  expect(screen.getByText(/HTTP 403 · REST insufficient_scope/)).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(send).toHaveBeenCalledTimes(2);
});

it('keeps browser stages when the server trace has expired and skips trace reads on a cache hit', async () => {
  modal();
  const send = vi
    .fn<typeof fetch>()
    .mockImplementation(async (url) =>
      url === '/graphql' ? reply({ data }) : new Response(null, { status: 404 }),
    );
  vi.stubGlobal('fetch', send);
  render(<Portal />);
  await screen.findByText('Fictional learner');
  await userEvent.click(screen.getByRole('button', { name: 'API activity' }));
  await screen.findByText(/trace unavailable or expired/);
  expect(usePortal.getState().activity[0]?.events.map((e) => e.stage)).toEqual([1, 2, 3, 21, 22]);
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  act(() => recordModuleView());
  await userEvent.click(screen.getByRole('button', { name: 'API activity' }));
  expect(screen.getByText(/no server log/)).toBeTruthy();
  expect(send).toHaveBeenCalledTimes(2);
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
});

it('shows progress independently of module titles and preserves a null activity date', async () => {
  vi.stubGlobal('fetch', async () =>
    reply({
      data: {
        ...data,
        studyModules: null,
        studyProgress: [
          {
            __typename: 'StudyProgress',
            moduleId: 'module-sec-202',
            percentComplete: 0,
            assessmentsSubmitted: 0,
            assessmentsTotal: 2,
            lastActivityAt: null,
          },
        ],
      },
      errors: [{ message: 'Unavailable', path: ['studyModules'], extensions: { code: 'TIMEOUT' } }],
    }),
  );
  render(<Portal />);
  await screen.findByText('No activity yet');
  expect(screen.getByRole('progressbar', { name: 'module-sec-202' }).getAttribute('value')).toBe(
    '0',
  );
  expect(screen.getByText('0 of 2 assessments submitted')).toBeTruthy();
  expect(screen.getByText('Modules unavailable.')).toBeTruthy();
});
