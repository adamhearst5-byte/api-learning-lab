import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Trace } from '@lab/request-tracing';
import { installBrowserLab } from '../src/browser/install';
import { portalClient, sessionHeaders, usePortal } from '../src/client';
import {
  LearnerOverviewDocument,
  CreateRequestDocument,
  UpdateRequestDocument,
  EscalateRequestDocument,
  CloseRequestDocument,
  NotificationsDocument,
  OpenSessionDocument,
  CloseSessionDocument,
} from '../src/generated/portal';

const network = vi.fn<typeof fetch>();
let restore: () => void;
beforeEach(() => {
  usePortal.getState().setRole('adviser');
  vi.stubGlobal('fetch', network);
  restore = installBrowserLab();
});
afterEach(() => {
  restore();
  vi.unstubAllGlobals();
  expect(network).not.toHaveBeenCalled();
});

function post(
  query: string,
  authorization = 'Bearer demo-adviser',
  variables: Record<string, unknown> = {},
) {
  return fetch('/graphql', {
    method: 'POST',
    headers: {
      ...sessionHeaders('adviser'),
      authorization,
      'content-type': 'application/json',
      'x-correlation-id': crypto.randomUUID(),
      'x-channel': 'LEARNING_PORTAL',
    },
    body: JSON.stringify({ query, variables }),
  });
}
const modules = 'query ReadModules($id: ID!) { studyModules(learnerId:$id){ title } }';
const traceUrl = (id: string) => '/learning/traces/' + id;
const assigned = 'learner-001';

it('executes a typed overview in Apollo and traces the four real handlers as simulated hops', async () => {
  const client = portalClient('adviser');
  const read = () => client.query({ query: LearnerOverviewDocument, variables: { id: assigned } });
  const { data } = await read();
  expect(data?.learnerProfile?.displayName).toBe('Example Learner One');
  expect(data?.studyModules?.[0]?.credits).toBe(20);
  expect(data?.studyProgress?.[0]).toMatchObject({
    moduleId: 'module-ts-101',
    percentComplete: 65,
  });
  expect(data?.supportRequests).toHaveLength(2);
  await read();
  expect(usePortal.getState().activity).toHaveLength(1);
  const { id } = usePortal.getState().activity[0]!;
  const headers = sessionHeaders('adviser');
  const res = await fetch(traceUrl(id), { headers });
  expect(res.headers.get('cache-control')).toBe('no-store');
  const { events }: Trace = await res.json();
  expect(events.every((event) => event.traceId === id && event.simulated)).toBe(true);
  expect([...new Set(events.map((e) => e.stage))].sort((a, b) => a - b)).toEqual([
    4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 17, 18, 19, 20,
  ]);
  const calls = events.filter((e) => e.stage === 15);
  expect(calls).toHaveLength(4);
  expect(new Set(calls.map((e) => e.requestId)).size).toBe(4);
  expect(JSON.stringify(events)).not.toContain(headers['x-lab-session']);
  expect(JSON.stringify(events)).not.toMatch(
    /demo-adviser|simulation-learner|learner-001|Example Learner/,
  );
  expect((await fetch(traceUrl(id), { headers: sessionHeaders('reader') })).status).toBe(404);
  expect(
    (await fetch(traceUrl(id), { headers: { ...headers, 'x-lab-session': crypto.randomUUID() } }))
      .status,
  ).toBe(404);
  expect((await fetch(traceUrl(id))).status).toBe(401);
  expect((await fetch(traceUrl(id), { headers, method: 'POST' })).status).toBe(405);
  client.stop();
});

it('preserves partial query data for a permitted sibling and never dispatches denied reads', async () => {
  const res = await post(
    '{ allowed: studyModules(learnerId:"learner-003"){title} denied: learnerProfile(learnerId:"learner-002"){displayName} }',
    'Bearer demo-reader',
  );
  expect(res.status).toBe(200);
  const id = res.headers.get('x-correlation-id')!;
  expect(await res.json()).toMatchObject({
    data: { allowed: [], denied: null },
    errors: [{ path: ['denied'], extensions: { code: 'FORBIDDEN', correlationId: id } }],
  });
  const trace: Trace = await (
    await fetch(traceUrl(id), { headers: sessionHeaders('reader') })
  ).json();
  expect(trace.events.filter((e) => e.stage === 15).map((e) => e.operation)).toEqual([
    'studyModules',
  ]);
  expect(trace.events.find((e) => e.errorCode === 'FORBIDDEN')?.stage).toBe(9);
});

it('keeps validation, missing identity, failed input and unknown learner outcomes distinct', async () => {
  for (const [query, token, id, status, code] of [
    ['{badField}', 'Bearer demo-adviser', assigned, 400, 'GRAPHQL_VALIDATION_FAILED'],
    ['{', 'Bearer demo-adviser', assigned, 400, 'GRAPHQL_PARSE_FAILED'],
    [modules, '', assigned, 401, 'UNAUTHENTICATED'],
    [modules, 'Bearer unknown', assigned, 401, 'UNAUTHENTICATED'],
    [modules, 'Bearer demo-adviser', null, 400, 'BAD_USER_INPUT'],
    [modules, 'Bearer demo-adviser', '001', 200, 'BAD_USER_INPUT'],
    [modules, 'Bearer demo-adviser', 'learner-999', 200, 'NOT_FOUND'],
  ] as const) {
    const res = await post(query, token, { id });
    expect(res.status).toBe(status);
    const response = await res.json();
    expect(response.errors[0].extensions).toEqual({
      code,
      requestId: res.headers.get('x-request-id'),
      correlationId: res.headers.get('x-correlation-id'),
    });
    expect(JSON.stringify(response)).not.toMatch(/badField|Bearer unknown|stacktrace/);
  }
});

it('uses the shared idempotency, session, ticket and notification rules until a reload', async () => {
  const client = portalClient('adviser');
  const { data: opened } = await client.mutate({
    mutation: OpenSessionDocument,
    variables: { id: assigned },
  });
  const { data: closed } = await client.mutate({
    mutation: CloseSessionDocument,
    variables: { id: opened!.openSession!.sessionId },
  });
  expect(closed?.closeSession?.status).toBe('closed');
  const input = {
    learnerId: assigned,
    category: 'technical',
    summary: 'Practice ticket',
    details: 'Synthetic example',
  };
  const variables = { input, key: 'test-key-123' };
  const create = () => client.mutate({ mutation: CreateRequestDocument, variables });
  const { data: created } = await create();
  expect((await create()).data).toEqual(created);
  const refs = { learnerId: assigned, requestId: created!.createSupportRequest!.requestId };
  const { data: changed } = await client.mutate({
    mutation: UpdateRequestDocument,
    variables: { ...refs, input: { summary: 'Revised' } },
  });
  expect(changed?.updateSupportRequest?.summary).toBe('Revised');
  await client.mutate({
    mutation: EscalateRequestDocument,
    variables: { ...refs, reason: 'Urgent' },
  });
  await client.mutate({
    mutation: CloseRequestDocument,
    variables: { ...refs, resolution: 'Resolved' },
  });
  const { data } = await client.query({ query: NotificationsDocument, variables: refs });
  expect(data?.notifications).toHaveLength(2);
  client.stop();
  restore();
  restore = installBrowserLab();
  const result = await post('{supportRequests(learnerId:"learner-001"){requestId}}');
  expect((await result.json()).data.supportRequests).toHaveLength(2);
});

it('fails closed on unsupported paths, oversized inputs and cancelled fetches', async () => {
  expect((await fetch('https://invalid.example/graphql', { method: 'POST' })).status).toBe(404);
  expect((await fetch('/other')).status).toBe(404);
  expect((await fetch('/graphql')).status).toBe(405);
  const tooLarge = await post(modules, undefined, { id: 'x'.repeat(32768) });
  expect(tooLarge.status).toBe(413);
  const controller = new AbortController();
  controller.abort();
  await expect(fetch('/graphql', { signal: controller.signal })).rejects.toMatchObject({
    name: 'AbortError',
  });
});
