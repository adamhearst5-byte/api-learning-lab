import { buildSchema, graphql } from 'graphql';
import {
  createContext,
  createTokenService,
  LabError,
  resolvers,
  typeDefs,
  type Context,
  type Transport,
} from '@lab/bff-core';
import {
  createLabStore,
  createSupportRequestApi,
  SUPPORT_REQUEST_AUDIENCE,
  SUPPORT_REQUEST_SCOPES,
} from '@lab/fictional-api-core';

const schema = buildSchema(typeDefs);
const learnerId = 'learner-001';
const args = { learnerId };
const correlationId = 'practice-08';

// Use the real schema, domain services, mapper, grant cache and HTTP error
// translation. Only transport, time, sign-in and response presentation are stubs.
function setup(send: Transport, access: 'allowed' | 'scope' | 'assignment' = 'allowed') {
  let calls = 0;
  const ctx = createContext(
    {
      send: async (...params) => {
        calls++;
        return send(...params);
      },
      getToken: async () => 'local-simulation',
      newId: () => 'hop-' + (calls + 1),
      nowMs: () => 0,
    },
    {
      adviserId: 'adviser-example',
      assignedLearners: access === 'assignment' ? [] : [learnerId],
      scopes: access === 'scope' ? [] : ['portal.read', 'portal.write'],
      correlationId,
      channel: 'LEARNING_PORTAL',
    },
  );
  return { ctx, count: () => calls };
}

function read(ctx: Context, source: string) {
  return graphql({
    schema,
    source,
    rootValue: {
      studyModules: () => resolvers.Query.studyModules(null, args, ctx),
      learnerProfile: () => resolvers.Query.learnerProfile(null, args, ctx),
      supportRequests: () => resolvers.Query.supportRequests(null, args, ctx),
    },
  });
}
function code(e: unknown) {
  if (e instanceof LabError) return e.code;
  throw e;
}

export async function permission(access: 'edge' | 'scope' | 'assignment' | 'allowed') {
  if (access === 'edge')
    return { HTTP: 403, Layer: 'Gateway', Code: 'Denied before GraphQL', 'REST calls': 0 };
  const { ctx, count } = setup(
    async () => ({ status: 200, body: { learner_id: learnerId, items: [] } }),
    access,
  );
  const reply = await read(ctx, '{ studyModules(learnerId:"learner-001") { credits } }');
  const fault = reply.errors?.[0];
  return {
    HTTP: 200,
    Layer:
      access === 'scope'
        ? 'Resolver scope'
        : access === 'assignment'
          ? 'Record assignment'
          : 'Catalogue',
    Code: fault ? code(fault.originalError) : 'None',
    'REST calls': count(),
  };
}

export async function partial(policy: 'discard' | 'first' | 'all') {
  const store = createLabStore();
  const { ctx } = setup(async (name) =>
    name === 'learner-context-api'
      ? { status: 200, body: store.learners.get(learnerId) }
      : { status: name === 'module-catalogue-api' ? 504 : 503, body: null },
  );
  const result = await read(
    ctx,
    `{
 learnerProfile(learnerId:"learner-001"){displayName}
 studyModules(learnerId:"learner-001"){title}
 supportRequests(learnerId:"learner-001"){status}
 }`,
  );
  const paths = result.errors?.map((e) => e.path?.[0] + ' · ' + code(e.originalError)).sort() ?? [];
  const shown = policy === 'all' ? paths : paths.slice(0, 1);
  return {
    HTTP: 200,
    Profile: result.data?.learnerProfile && policy !== 'discard' ? 'Visible' : 'Hidden',
    'Error paths': shown.join(', '),
    'Errors shown': shown.length,
    Reference: policy === 'all' ? ctx.caller.correlationId : 'Hidden',
  };
}

export async function idle(strategy: 'separate' | 'stale' | 'shared') {
  let now = 0;
  let acquisitions = 0;
  const fresh = () =>
    createTokenService(
      async () => {
        acquisitions++;
        return { accessToken: 'local-simulation', expiresAtMs: now + 60000 };
      },
      () => now,
    );
  const acquire = fresh();
  const audience = 'module-catalogue-api',
    scope = 'module-catalogue.read';
  const cached = await acquire(audience, scope);
  now = 61000;
  const before = acquisitions;
  const { ctx, count } = setup(async () => ({
    status: strategy === 'stale' ? 401 : 200,
    body: { learner_id: learnerId, items: [] },
  }));
  ctx.deps.getToken =
    strategy === 'stale'
      ? async () => cached
      : strategy === 'shared'
        ? acquire
        : (...params) => fresh()(...params);
  const outcomes = await Promise.all(
    [1, 2].map(() => resolvers.Query.studyModules(null, args, ctx).then(() => 'OK', code)),
  );
  return {
    'Grant age': '61 s',
    Lifetime: '60 s',
    Renewals: acquisitions - before,
    'REST calls': count(),
    Outcome: outcomes.join(' + '),
  };
}

export async function latency(ms: number) {
  let elapsed = 0;
  const { ctx, count } = setup(async (_name, _request, budget = 0) => {
    elapsed = Math.min(ms, budget);
    if (ms >= budget) throw new LabError('TIMEOUT');
    return { status: 200, body: { learner_id: learnerId, items: [] } };
  });
  const outcome = await resolvers.Query.studyModules(null, args, ctx).then(() => 'OK', code);
  return {
    'Stub delay (ms)': ms,
    'Elapsed (ms)': elapsed,
    'REST attempts': count(),
    Outcome: outcome,
  };
}

const input = {
  learnerId,
  category: 'technical',
  summary: 'Fictional enquiry',
  details: 'Exercise only',
};
const idempotencyKey = 'practice-08-write';
export async function quota(policy: 'immediate' | 'one' | 'wait') {
  const { ctx, count } = setup(async () => ({ status: 429, retryAfter: '12', body: null }));
  async function create() {
    try {
      await resolvers.Mutation.createSupportRequest(null, { input, idempotencyKey }, ctx);
    } catch (e) {
      if (e instanceof LabError) return e;
      throw e;
    }
    throw Error('A quota rejection was expected.');
  }
  const error = await create();
  // Only the deliberately broken caller makes a second submission. The
  // BFF's own write client is exercised unchanged and never retries it.
  if (policy === 'immediate') await create();
  return {
    'Gateway HTTP': 429,
    Code: error.code,
    'Retry-After (s)': error.retryAfterSeconds ?? 'Missing',
    'Write attempts': count(),
    'Next action':
      policy === 'wait'
        ? 'Wait for user after 12 s'
        : policy === 'one'
          ? 'Hide retry advice'
          : 'Resend now',
  };
}

export async function contract(variant: 'drift' | 'type' | 'query' | 'valid') {
  const row = createLabStore().modulesByLearner.get(learnerId)![0]!;
  const { credit_value, ...rest } = row;
  const dto =
    variant === 'drift'
      ? { ...rest, credits: credit_value }
      : variant === 'type'
        ? { ...rest, credit_value: String(credit_value) }
        : row;
  const field = variant === 'query' ? 'credit_value' : 'credits';
  const { ctx, count } = setup(async () => ({
    status: 200,
    body: { learner_id: learnerId, items: [dto] },
  }));
  const response = await read(ctx, '{studyModules(learnerId:"learner-001"){' + field + '}}');
  const error = response.errors?.[0];
  const items = response.data?.studyModules as { credits: number }[] | null | undefined;
  return {
    'Query field': field,
    'REST calls': count(),
    'REST field': count()
      ? variant === 'drift'
        ? 'credits'
        : variant === 'type'
          ? 'credit_value (text)'
          : 'credit_value (number)'
      : 'Skipped',
    Outcome: error ? (error.path ? code(error.originalError) : 'GRAPHQL_VALIDATION_FAILED') : 'OK',
    'Mapped credits': items?.[0]?.credits ?? 'None',
  };
}

function support() {
  const store = createLabStore();
  const api = createSupportRequestApi({
    store,
    verifyToken: async () => ({
      subject: 'learning-bff',
      scopes: [SUPPORT_REQUEST_SCOPES.write, SUPPORT_REQUEST_SCOPES.read],
      audience: SUPPORT_REQUEST_AUDIENCE,
    }),
    now: () => new Date('2026-04-12T10:00:00Z'),
    newId: () => correlationId,
  });
  const headers = { authorization: 'Bearer local-simulation', 'x-channel': 'LEARNING_PORTAL' };
  return { store, api, headers };
}
export async function replay(policy: 'new' | 'changed' | 'repeat') {
  const { api, store } = support();
  const initial = store.supportRequests.size;
  let status = 0;
  const { ctx } = setup(async (_, req) => {
    const response = await api.handle(req);
    status = response.status;
    return response;
  });
  function create(key: string, summary: string) {
    return resolvers.Mutation.createSupportRequest(
      null,
      { idempotencyKey: key, input: { ...input, summary } },
      ctx,
    ).then((row) => row.requestId, code);
  }
  const first = await create(idempotencyKey, input.summary);
  const second = await create(
    policy === 'new' ? 'other-operation' : idempotencyKey,
    policy === 'changed' ? 'Changed summary' : input.summary,
  );
  return {
    Key: policy === 'new' ? 'New' : 'Reused',
    Body: policy === 'changed' ? 'Changed' : 'Same',
    First: first,
    Second: second,
    'Second HTTP': status,
    'Records added': store.supportRequests.size - initial,
    Replayed: first === second ? 'Yes' : 'No',
  };
}
export async function conflict(policy: 'edit' | 'wording' | 'check') {
  const { api, headers } = support();
  const path = '/support-requests/request-demo-002';
  const item = await api.handle({ path, method: 'GET', headers });
  const state = (item.body as { status: string }).status;
  const stop = policy === 'check' && state === 'closed';
  const response = stop
    ? undefined
    : await api.handle({
        path,
        method: 'PATCH',
        headers,
        body: { summary: policy === 'wording' ? 'Different text' : 'Attempted edit' },
      });
  const body = response?.body as { error?: { code: string } } | undefined;
  return {
    State: state,
    'Write attempts': Number(!stop),
    'PATCH status': response?.status ?? 'Skipped',
    Outcome: stop ? 'Explain closure' : (body?.error?.code ?? 'Changed'),
  };
}
