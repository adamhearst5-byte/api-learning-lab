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

it('leaves the progress integration out of the GraphQL schema', async (t) => {
  const run = await launch(t, async () => {
    throw new Error();
  });
  const { body } = await run('{studyProgress(learnerId:"learner-001"){percentComplete}}');
  assert.equal(body.errors?.[0]?.extensions.code, 'GRAPHQL_VALIDATION_FAILED');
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
