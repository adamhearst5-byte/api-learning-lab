import { randomUUID } from 'node:crypto';
import { TraceCollector, type Trace } from '@lab/request-tracing';
import { createGateway } from '../src/gateway';
import express from 'express';
import { once } from 'node:events';
import { it, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import type { Express } from 'express';
import { createHost, verifyLocalLabel } from '@lab/local-apis';
import type { Audience, Transport } from '@lab/bff-core';
import { createLocalBff } from '../src/server';
import { localDependencies, httpTransport } from '../src/local';

async function listen(t: TestContext, app: Express) {
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  return 'http://127.0.0.1:' + addr.port;
}

interface Result {
  errors?: {
    extensions: {
      code: string;
      correlationId: string;
      requestId: string;
      retryAfterSeconds?: number;
    };
  }[];
  data?: {
    session?: { status: string };
    openSession?: { sessionId: string };
    closeSession?: { status: string };
    updateSupportRequest?: { summary: string };
    escalateSupportRequest?: { priority: string };
    closeSupportRequest?: { resolution: string };
    notifications?: { kind: string }[];
    learnerProfile?: { displayName: string };
    studyModules?: { credits: number }[] | null;
    studyProgress?:
      | {
          moduleId: string;
          percentComplete: number;
          assessmentsSubmitted: number;
          assessmentsTotal: number;
          lastActivityAt: string | null;
        }[]
      | null;
    supportRequests?: { requestId: string }[];
    createSupportRequest?: { requestId: string; openedBy: string };
  };
}
async function launch(t: TestContext, send?: Transport) {
  const origins = new Map<Audience, string>();
  if (!send) {
    for (const name of [
      'learner-context-api',
      'module-catalogue-api',
      'study-progress-api',
      'support-request-api',
    ] as const) {
      origins.set(name, await listen(t, createHost(name, verifyLocalLabel)));
    }
  }
  const { app, stop } = await createLocalBff(
    localDependencies(
      send ??
        httpTransport((name) => {
          const url = origins.get(name);
          assert.ok(url);
          return url;
        }),
    ),
  );
  t.after(stop);
  const url = (await listen(t, app)) + '/graphql';
  return async (query: string, label = 'demo-adviser', variables: Record<string, string> = {}) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: 'Bearer ' + label,
        'x-channel': 'LEARNING_PORTAL',
        'x-correlation-id': 'learning-action',
      },
      body: JSON.stringify({ query, variables }),
    });
    const body = (await res.json()) as Result;
    return { res, body };
  };
}

const read = `query Portal($id:ID!){
  learnerProfile(learnerId:$id){displayName}
  studyModules(learnerId:$id){credits}
  supportRequests(learnerId:$id){requestId}
}`;
const write = `mutation Create {
  createSupportRequest(input:{learnerId:"learner-001",category:"technical",summary:"Example",details:"Upload stopped"},idempotencyKey:"shared-key-001"){
    requestId openedBy
  }
}`;

it('executes a combined portal query over HTTP and distinguishes empty from missing', async (t) => {
  const run = await launch(t);
  const { res, body } = await run(read, 'demo-reader', { id: 'learner-001' });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-correlation-id'), 'learning-action');
  assert.equal(body.errors, undefined);
  assert.equal(body.data?.learnerProfile?.displayName, 'Example Learner One');
  assert.equal(body.data?.studyModules?.[0]?.credits, 20);
  assert.equal(body.data?.supportRequests?.length, 2);
  const empty = await run(read, 'demo-reader', { id: 'learner-003' });
  assert.deepEqual(empty.body.data?.studyModules, []);
  const missing = await run(read, 'demo-reader', { id: 'learner-999' });
  assert.equal(missing.res.status, 200);
  assert.equal(missing.body.data?.studyModules, null);
  assert.equal(missing.body.errors?.[0]?.extensions.code, 'NOT_FOUND');
});

it('distinguishes invalid user tokens from missing write scope and rejects both before transport', async (t) => {
  let calls = 0;
  const run = await launch(t, async () => {
    calls++;
    throw new Error();
  });
  const invalid = await run(write, 'demo-modules');
  assert.equal(invalid.res.status, 401);
  const denied = await run(write, 'demo-reader');
  assert.equal(denied.res.status, 200);
  assert.equal(denied.body.errors?.[0]?.extensions.code, 'FORBIDDEN');
  assert.equal(calls, 0);
});

it('creates one support request for two identical mutations and derives the adviser from the caller', async (t) => {
  const run = await launch(t);
  const first = await run(write);
  const replay = await run(write);
  assert.equal(first.body.errors, undefined);
  assert.equal(first.body.data?.createSupportRequest?.openedBy, 'adviser-example');
  assert.deepEqual(first.body.data, replay.body.data);
  const after = await run(read, 'demo-adviser', { id: 'learner-001' });
  assert.equal(after.body.data?.supportRequests?.length, 3);
});

it('keeps service diagnostics and response bodies outside the GraphQL error', async (t) => {
  const run = await launch(t, async () => ({
    status: 500,
    body: { details: 'private service detail' },
  }));
  const { body } = await run(read, 'demo-adviser', { id: 'learner-001' });
  assert.equal(body.errors?.[0]?.extensions.code, 'SERVICE_UNAVAILABLE');
  assert.doesNotMatch(JSON.stringify(body), /private service detail|stacktrace/);
});

const progress = (id: string) => `{ studyProgress(learnerId:"${id}") {
    moduleId percentComplete assessmentsSubmitted assessmentsTotal lastActivityAt
} }`;
for (const mode of ['direct', 'gateway'] as const) {
  it('maps the progress contract and traces a redacted ' + mode + ' call', async (t) => {
    const run = await traced(t, mode);
    const { result, events } = await run(progress('learner-001'), 'LEARNING_PORTAL', 'reader');
    assert.equal(result.errors, undefined);
    assert.deepEqual(result.data?.studyProgress?.[0], {
      moduleId: 'module-ts-101',
      percentComplete: 65,
      assessmentsSubmitted: 2,
      assessmentsTotal: 3,
      lastActivityAt: '2026-01-14T16:05:00.000Z',
    });
    const sent = events.find((e) => e.stage === 13 && e.operation === 'studyProgress');
    assert.equal(sent?.target, 'study-progress-api');
    assert.equal(sent?.safeInput.path, '/learners/:id/progress');
    assert.equal(
      events.some((e) => e.stage === 14),
      mode === 'gateway',
    );
    assert.equal(
      events.some((e) => e.safeInput.scope === 'study-progress.read'),
      true,
    );
    assert.doesNotMatch(JSON.stringify(events), /learner-001|demo-progress|module-ts-101/);
    assert.deepEqual((await run(progress('learner-003'))).result.data?.studyProgress, []);
    const inactive = (await run(progress('learner-002'))).result.data?.studyProgress?.[1];
    assert.equal(inactive?.percentComplete, 0);
    assert.equal(inactive?.lastActivityAt, null);
    const denied = await run(progress('learner-002'), 'LEARNING_PORTAL', 'reader');
    assert.equal(denied.result.data?.studyProgress, null);
    assert.equal(denied.result.errors?.[0]?.extensions.code, 'FORBIDDEN');
    assert.equal(
      denied.events.some((e) => e.stage >= 10 && e.stage <= 17),
      false,
    );
  });
}

it('rejects malformed progress and mismatched ownership without erasing the catalogue', async (t) => {
  const item = {
    module_id: 'module-ts-101',
    percent_complete: 65,
    assessments_submitted: 2,
    assessments_total: 3,
    last_activity_at: null,
  };
  let payload: unknown;
  const run = await launch(t, async (name) => ({
    status: 200,
    body: name === 'study-progress-api' ? payload : { learner_id: 'learner-001', items: [] },
  }));
  for (payload of [
    { learner_id: 'learner-002', items: [item] },
    { learner_id: 'learner-001', items: [{ ...item, percent_complete: 101 }] },
    { learner_id: 'learner-001', items: [{ ...item, assessments_submitted: 4 }] },
    { learner_id: 'learner-001', items: [{ ...item, assessments_total: 2147483648 }] },
  ]) {
    const { body } = await run(
      '{ studyModules(learnerId:"learner-001"){ title } studyProgress(learnerId:"learner-001"){percentComplete} }',
    );
    assert.deepEqual(body.data?.studyModules, []);
    assert.equal(body.data?.studyProgress, null);
    assert.equal(body.errors?.[0]?.extensions.code, 'INVALID_RESPONSE');
  }
});

it('keeps a successful sibling field when the catalogue returns an invalid body', async (t) => {
  const run = await launch(t, async (name) => {
    if (name === 'module-catalogue-api') return { status: 200, body: { items: null } };
    return { status: 200, body: { learner_id: 'learner-001', items: [] } };
  });
  const { body } = await run(
    '{studyModules(learnerId:"learner-001"){title} supportRequests(learnerId:"learner-001"){summary}}',
  );
  assert.equal(body.data?.studyModules, null);
  assert.deepEqual(body.data?.supportRequests, []);
  assert.equal(body.errors?.[0]?.extensions.code, 'INVALID_RESPONSE');
});

it('opens, reads and closes an adviser session and refuses cross-account reads', async (t) => {
  const run = await launch(t);
  const open = await run('mutation {openSession(learnerId:"learner-001"){sessionId}}');
  const id = open.body.data?.openSession?.sessionId;
  assert.ok(id);
  const get = '{session(sessionId:"' + id + '"){status}}';
  assert.equal((await run(get)).body.data?.session?.status, 'open');
  assert.equal((await run(get, 'demo-reader')).body.errors?.[0]?.extensions.code, 'FORBIDDEN');
  const close = 'mutation {closeSession(sessionId:"' + id + '"){status}}';
  assert.equal((await run(close)).body.data?.closeSession?.status, 'closed');
  assert.equal((await run(close)).body.errors?.[0]?.extensions.code, 'CONFLICT');
});

it('checks ownership before an edit and exposes escalation and closure notifications', async (t) => {
  const run = await launch(t);
  const ids = 'learnerId:"learner-001",requestId:"request-demo-001"';
  const edit = 'mutation {updateSupportRequest(' + ids + ',input:{summary:"Updated"}){summary}}';
  assert.equal(
    (await run(edit.replace('learner-001', 'learner-002'))).body.errors?.[0]?.extensions.code,
    'NOT_FOUND',
  );
  assert.equal((await run(edit)).body.data?.updateSupportRequest?.summary, 'Updated');
  assert.equal(
    (await run('mutation {escalateSupportRequest(' + ids + ',reason:"Urgent"){priority}}')).body
      .data?.escalateSupportRequest?.priority,
    'high',
  );
  assert.equal(
    (await run('mutation {closeSupportRequest(' + ids + ',resolution:"Fixed"){resolution}}')).body
      .data?.closeSupportRequest?.resolution,
    'Fixed',
  );
  assert.equal((await run(edit)).body.errors?.[0]?.extensions.code, 'CONFLICT');
  assert.deepEqual((await run('{notifications(' + ids + '){kind}}')).body.data?.notifications, [
    { kind: 'escalation' },
    { kind: 'closure' },
  ]);
});

for (const gateway of [false, true]) {
  it(
    'applies the same success, schema, quota and error contracts ' +
      (gateway ? 'through the gateway' : 'to a fixed stub'),
    async (t) => {
      const seen: string[] = [];
      let mode = 200;
      const stub: Transport = async (_aud, request) => {
        seen.push(request.headers['x-correlation-id'] ?? '');
        return {
          status: mode === 999 ? 200 : mode,
          body: mode === 999 ? {} : { learner_id: 'learner-001', items: [] },
          retryAfter: mode === 429 ? '10' : undefined,
        };
      };
      const base = gateway ? await listen(t, createGateway(stub)) : '';
      const run = await launch(t, gateway ? httpTransport((name) => base + '/' + name) : stub);
      const modules = '{studyModules(learnerId:"learner-001"){title}}';
      assert.deepEqual((await run(modules)).body.data?.studyModules, []);
      for (const [status, code] of [
        [403, 'FORBIDDEN'],
        [409, 'CONFLICT'],
        [429, 'RATE_LIMITED'],
        [999, 'INVALID_RESPONSE'],
      ] as const) {
        mode = status;
        const { body, res } = await run(modules);
        const ext = body.errors?.[0]?.extensions;
        assert.equal(ext?.code, code);
        assert.equal(ext?.correlationId, 'learning-action');
        assert.equal(ext?.requestId, res.headers.get('x-request-id'));
        if (status === 429) assert.equal(ext?.retryAfterSeconds, 10);
      }
      assert.deepEqual(seen, Array(5).fill('learning-action'));
    },
  );
}
it('rejects wrong audience and enforces a per-route gateway quota', async (t) => {
  const url =
    (await listen(
      t,
      createGateway(async () => ({ status: 200, body: {} }), 1),
    )) + '/module-catalogue-api/health';
  const get = (label: string) => fetch(url, { headers: { authorization: 'Bearer ' + label } });
  assert.equal((await get('demo-context')).status, 401);
  assert.equal((await get('demo-modules')).status, 200);
  const limited = await get('demo-modules');
  assert.equal(limited.status, 429);
  assert.ok(limited.headers.get('retry-after'));
});
it('includes safe IDs on transport and validation errors', async (t) => {
  const run = await launch(t, async () => {
    throw new Error();
  });
  for (const { res, body } of [
    await run('{unknown}'),
    await run('{unknown}', 'invalid'),
    await run('{'),
  ]) {
    assert.equal(body.errors?.[0]?.extensions.correlationId, 'learning-action');
    assert.equal(body.errors?.[0]?.extensions.requestId, res.headers.get('x-request-id'));
  }
});
it('aborts a stalled response body after the REST deadline', async (t) => {
  const app = express();
  app.use((_req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.write('{');
  });
  const url = await listen(t, app);
  const run = await launch(
    t,
    httpTransport(() => url),
  );
  const start = Date.now();
  const result = await run('{studyModules(learnerId:"learner-001"){title}}');
  assert.equal(result.body.errors?.[0]?.extensions.code, 'TIMEOUT');
  assert.ok(Date.now() - start >= 2850);
});

async function traced(t: TestContext, mode: 'direct' | 'gateway' | 'retry' | 'limited' = 'direct') {
  const traces = new TraceCollector();
  const origins = new Map<Audience, string>();
  for (const name of [
    'learner-context-api',
    'module-catalogue-api',
    'study-progress-api',
    'support-request-api',
  ] as const)
    origins.set(name, await listen(t, createHost(name, verifyLocalLabel, traces)));
  const direct = httpTransport((name) => origins.get(name)!);
  let send = direct;
  if (mode === 'gateway' || mode === 'limited') {
    const url = await listen(t, createGateway(direct, mode === 'limited' ? 0 : 240, traces));
    send = httpTransport((name) => url + '/' + name);
  }
  if (mode === 'retry') {
    let first = true;
    send = async (name, req) => {
      if (first) {
        first = false;
        return { status: 401, body: null };
      }
      return direct(name, req);
    };
  }
  const { app, stop } = await createLocalBff(localDependencies(send), traces);
  t.after(stop);
  const url = await listen(t, app);
  const session = randomUUID();
  return async (query: string, channel = 'LEARNING_PORTAL', role = 'adviser') => {
    const id = randomUUID();
    const headers = { authorization: 'Bearer demo-' + role, 'x-lab-session': session };
    const res = await fetch(url + '/graphql', {
      method: 'POST',
      headers: {
        ...headers,
        'x-channel': channel,
        'x-correlation-id': id,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ query }),
    });
    const result = (await res.json()) as Result;
    const read = (extra: Record<string, string> = {}, method = 'GET') =>
      fetch(url + '/learning/traces/' + id, { headers: { ...headers, ...extra }, method });
    const response = await read();
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const trace = (await response.json()) as Trace;
    assert.ok(trace.events.every((e) => e.correlationId === id));
    assert.equal(trace.events.at(-1)?.stage, 20);
    assert.equal(trace.events.at(-1)?.requestId, res.headers.get('x-request-id'));
    return { read, result, events: trace.events, res, session };
  };
}
const modulesQuery = '{ studyModules(learnerId:"learner-001"){ credits } }';

it('restricts trace reads to the same synthetic account and session and exposes no write route', async (t) => {
  const run = await traced(t);
  const { read, events, session } = await run(modulesQuery);
  assert.equal((await read({ authorization: '' })).status, 401);
  assert.equal((await read({ authorization: 'Bearer demo-reader' })).status, 404);
  assert.equal((await read({ 'x-lab-session': randomUUID() })).status, 404);
  assert.equal((await read({ 'x-lab-session': '' })).status, 404);
  assert.equal((await read({}, 'POST')).status, 404);
  assert.ok(!JSON.stringify(events).includes(session));
  assert.doesNotMatch(JSON.stringify(events), /demo-adviser|demo-modules/);
  assert.equal(
    events.some((e) => [14, 16].includes(e.stage)),
    false,
  );
  assert.equal(
    events.find((e) => e.stage === 15)?.requestId,
    events.find((e) => e.stage === 13)?.requestId,
  );
  assert.equal(
    (await run(modulesQuery)).events.find((e) => e.stage === 11)?.safeOutput.decision,
    'reused',
  );
});
it('joins parallel fields through the proxy without mixing request IDs or logging arbitrary operation names', async (t) => {
  const run = await traced(t, 'gateway');
  const { events } = await run(
    'query SecretCanary { aliasCanary:studyModules(learnerId:"learner-001"){credits} learnerProfile(learnerId:"learner-001"){email} }',
  );
  assert.deepEqual(
    [...new Set(events.map((e) => e.stage))].sort((a, b) => a - b),
    Array.from({ length: 17 }, (_, i) => i + 4),
  );
  assert.doesNotMatch(JSON.stringify(events), /Canary|learner-001|@/);
  for (const field of ['studyModules', 'learnerProfile']) {
    const at = (stage: number) => events.find((e) => e.operation === field && e.stage === stage)!;
    assert.equal(at(13).requestId, at(14).requestId);
    assert.equal(at(15).requestId, at(14).nextRequestId);
    assert.notEqual(at(15).requestId, at(13).requestId);
    assert.equal(at(16).statusCode, 200);
  }
  assert.equal(new Set(events.map((e) => e.requestId)).size, 5);
});
it('distinguishes domain failures, field errors and HTTP success, and stops at denied scopes or bad documents', async (t) => {
  const run = await traced(t);
  const { events, res } = await run(write, 'OTHER');
  assert.equal(res.status, 200);
  assert.equal(events.find((e) => e.stage === 15)?.errorCode, 'channel_not_permitted');
  assert.equal(events.find((e) => e.stage === 19)?.errorCode, 'FORBIDDEN');
  const denied = await run(
    'mutation {openSession(learnerId:"learner-001"){sessionId}}',
    'LEARNING_PORTAL',
    'reader',
  );
  assert.equal(denied.events.find((e) => e.stage === 9)?.errorCode, 'FORBIDDEN');
  assert.equal(
    denied.events.some((e) => e.stage >= 10 && e.stage <= 17),
    false,
  );
  const invalid = await run('{ badField }');
  assert.equal(invalid.events.find((e) => e.stage === 7)?.errorCode, 'GRAPHQL_VALIDATION_FAILED');
  assert.equal(
    invalid.events.some((e) => e.stage === 8),
    false,
  );
});
it('preserves each read attempt and records rate limiting before REST', async (t) => {
  const retry = await traced(t, 'retry');
  const { events } = await retry(modulesQuery);
  const attempts = events.filter((e) => e.stage === 17);
  assert.deepEqual(
    attempts.map((e) => [e.attempt, e.statusCode]),
    [
      [1, 401],
      [2, 200],
    ],
  );
  assert.notEqual(attempts[0]?.requestId, attempts[1]?.requestId);
  const limited = await traced(t, 'limited');
  const denied = await limited(modulesQuery);
  assert.equal(denied.events.find((e) => e.stage === 14)?.statusCode, 429);
  assert.equal(
    denied.events.some((e) => e.stage === 15),
    false,
  );
});

it('checks learner assignments per field and preserves the permitted sibling', async (t) => {
  const run = await traced(t, 'gateway');
  const query =
    '{ learnerProfile(learnerId:"learner-001"){displayName} studyModules(learnerId:"learner-002"){credits} }';
  const { res, result, events } = await run(query, 'LEARNING_PORTAL', 'reader');
  assert.equal(res.status, 200);
  assert.equal(result.data?.learnerProfile?.displayName, 'Example Learner One');
  assert.equal(result.data?.studyModules, null);
  assert.equal(result.errors?.[0]?.extensions.code, 'FORBIDDEN');
  const modules = events.filter((e) => e.operation === 'studyModules');
  assert.deepEqual(
    modules.filter((e) => e.stage === 9).map((e) => [e.safeInput.check, e.safeOutput.decision]),
    [
      ['scope', 'allowed'],
      ['assignment', 'denied'],
    ],
  );
  assert.equal(
    modules.some((e) => e.stage >= 10 && e.stage <= 17),
    false,
  );
  assert.equal(events.filter((e) => e.stage === 15).length, 1);
  assert.doesNotMatch(JSON.stringify(events), /learner-00[12]|adviser-second/);
  assert.equal((await run(query)).result.errors, undefined);
});

it('denies unassigned reads and writes before any REST call even with both portal scopes', async (t) => {
  let calls = 0;
  const run = await launch(t, async () => {
    calls++;
    throw new Error('Unexpected request');
  });
  const ids = 'learnerId:"learner-004", requestId:"request-demo-001"';
  for (const query of [
    '{learnerProfile(learnerId:"learner-004"){learnerId} studyModules(learnerId:"learner-004"){credits} supportRequests(learnerId:"learner-004"){summary}}',
    '{notifications(' + ids + '){kind}}',
    'mutation { openSession(learnerId:"learner-004"){status} }',
    write.replace('learner-001', 'learner-004'),
    'mutation { updateSupportRequest(' + ids + ',input:{summary:"Changed"}){summary} }',
    'mutation { escalateSupportRequest(' + ids + ',reason:"Example"){priority} }',
    'mutation { closeSupportRequest(' + ids + ',resolution:"Example"){status} }',
  ]) {
    const { body } = await run(query);
    assert.ok(body.errors?.length);
    assert.ok(body.errors.every((e) => e.extensions.code === 'FORBIDDEN'));
  }
  assert.equal(calls, 0);
});
