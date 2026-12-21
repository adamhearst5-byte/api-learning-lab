import assert from 'node:assert/strict';
import { it } from 'node:test';
import {
  createContext,
  createTokenService,
  LabError,
  resolvers,
  type Transport,
} from '../src/index';

it('caches separately by audience and scope, coalesces concurrent calls and renews early', async () => {
  let calls = 0;
  let now = 0;
  const token = createTokenService(
    async () => ({ accessToken: 'local-' + ++calls, expiresAtMs: now + 60000 }),
    () => now,
  );
  const read = () => token('catalogue', 'read');
  assert.deepEqual(await Promise.all([read(), read(), read()]), ['local-1', 'local-1', 'local-1']);
  assert.equal(await token('catalogue', 'write'), 'local-2');
  assert.equal(await token('context', 'read'), 'local-3');
  now = 54999;
  assert.equal(await read(), 'local-1');
  now = 55000;
  assert.equal(await read(), 'local-4');
  assert.equal(calls, 4);
});

it('discards a failed or expired grant so the next call can recover', async () => {
  let attempts = 0;
  const get = createTokenService(
    async () => {
      attempts++;
      if (attempts === 1) throw new Error('unavailable');
      return { accessToken: 'local', expiresAtMs: attempts === 2 ? 0 : 60000 };
    },
    () => 0,
  );
  await assert.rejects(get('context', 'read'));
  await assert.rejects(get('context', 'read'));
  assert.equal(await get('context', 'read'), 'local');
});

function context(send: Transport) {
  return createContext(
    { send, getToken: async () => 'demo-modules', newId: () => 'second-hop' },
    {
      adviserId: 'adviser-example',
      assignedLearners: ['learner-001'],
      scopes: ['portal.read', 'portal.write'],
      correlationId: 'action-1',
      channel: 'LEARNING_PORTAL',
    },
  );
}

const errorCode = (code: string) => (err: unknown) => err instanceof LabError && err.code === code;
const args = { learnerId: 'learner-001' };

it('sends an application grant and separate hop and correlation IDs, then maps validated fields', async () => {
  let recorded;
  const ctx = context(async (audience, request) => {
    recorded = { audience, request };
    return {
      status: 200,
      body: {
        learner_id: 'learner-001',
        items: [
          {
            module_id: 'module-api-102',
            title: 'Designing HTTP APIs',
            level: 4,
            credit_value: 20,
            delivery: 'online',
            enrolment_status: 'enrolled',
            internal: 'omit',
          },
        ],
      },
    };
  });
  const rows = await resolvers.Query.studyModules(null, args, ctx);
  assert.deepEqual(recorded, {
    audience: 'module-catalogue-api',
    request: {
      path: '/learners/learner-001/modules',
      method: 'GET',
      body: undefined,
      headers: {
        authorization: 'Bearer demo-modules',
        'x-channel': 'LEARNING_PORTAL',
        'x-request-id': 'second-hop',
        'x-correlation-id': 'action-1',
      },
    },
  });
  assert.deepEqual(rows, [
    {
      moduleId: 'module-api-102',
      title: 'Designing HTTP APIs',
      level: 4,
      credits: 20,
      delivery: 'online',
      enrolmentStatus: 'enrolled',
    },
  ]);
});

for (const body of [
  { learner_id: 'learner-001', items: [{ module_id: 'module-api-102' }] },
  { learner_id: 'learner-002', items: [] },
]) {
  it('rejects a malformed or mismatched module list for ' + body.learner_id, async () => {
    const ctx = context(async () => ({ status: 200, body }));
    await assert.rejects(
      resolvers.Query.studyModules(null, args, ctx),
      errorCode('INVALID_RESPONSE'),
    );
  });
}

it('rejects an invalid learner before making a REST call', () => {
  let sent = false;
  const ctx = context(async () => {
    sent = true;
    return { status: 200, body: null };
  });
  assert.throws(
    () => resolvers.Query.studyModules(null, { learnerId: 'unknown' }, ctx),
    errorCode('BAD_USER_INPUT'),
  );
  assert.equal(sent, false);
});

it('reports a failed write without automatically repeating it', async () => {
  let calls = 0;
  const ctx = context(async () => {
    calls++;
    throw new Error('lost reply');
  });
  await assert.rejects(
    resolvers.Mutation.createSupportRequest(
      null,
      {
        input: { ...args, category: 'technical', summary: 'Problem', details: '' },
        idempotencyKey: 'unique-key-01',
      },
      ctx,
    ),
    errorCode('SERVICE_UNAVAILABLE'),
  );
  assert.equal(calls, 1);
});

it('refreshes a rejected read grant once within the same deadline and changes hop IDs', async () => {
  let grants = 0,
    now = 0,
    ids = 0;
  const getToken = createTokenService(
    async () => ({ accessToken: 'grant-' + ++grants, expiresAtMs: 99999 }),
    () => now,
  );
  const attempts: unknown[] = [];
  const ctx = createContext(
    {
      nowMs: () => now,
      newId: () => String(++ids),
      getToken,
      send: async (_name, req, remaining) => {
        attempts.push([
          remaining,
          req.headers.authorization,
          req.headers['x-request-id'],
          req.headers['x-correlation-id'],
        ]);
        now += 1200;
        return { status: 401, body: null };
      },
    },
    {
      adviserId: 'adviser-example',
      assignedLearners: ['learner-001'],
      scopes: ['portal.read'],
      correlationId: 'action',
    },
  );
  await assert.rejects(
    resolvers.Query.studyModules(null, args, ctx),
    errorCode('APPLICATION_AUTH_FAILED'),
  );
  assert.deepEqual(attempts, [
    [3000, 'Bearer grant-1', '1', 'action'],
    [1800, 'Bearer grant-2', '2', 'action'],
  ]);
  assert.equal(grants, 2);
});
it('does not replay a write after 401 or a read after 403', async () => {
  const methods: string[] = [];
  const ctx = context(async (_, req) => {
    methods.push(req.method);
    return { status: req.method === 'GET' ? 403 : 401, body: null };
  });
  await assert.rejects(
    resolvers.Mutation.openSession(null, args, ctx),
    errorCode('APPLICATION_AUTH_FAILED'),
  );
  await assert.rejects(resolvers.Query.studyModules(null, args, ctx), errorCode('FORBIDDEN'));
  assert.deepEqual(methods, ['POST', 'GET']);
});

it('checks the current learner assignment on an owned session before reading or closing it', async () => {
  const methods: string[] = [];
  const ctx = context(async (_, request) => {
    methods.push(request.method);
    return {
      status: 200,
      body: {
        session_id: 'session-demo-001',
        adviser_id: 'adviser-example',
        learner_id: 'learner-002',
        status: 'open',
        opened_at: '2026-01-15T09:30:00.000Z',
        closed_at: null,
      },
    };
  });
  const session = { sessionId: 'session-demo-001' };
  await assert.rejects(resolvers.Query.session(null, session, ctx), errorCode('FORBIDDEN'));
  await assert.rejects(resolvers.Mutation.closeSession(null, session, ctx), errorCode('FORBIDDEN'));
  assert.deepEqual(methods, ['GET', 'GET']);
});
