import assert from 'node:assert/strict';
import { once } from 'node:events';
import { it, type TestContext } from 'node:test';
import { createHost, verifyLocalLabel, type Service } from '../src/index';

async function listen(t: TestContext, name: Service, verify = verifyLocalLabel) {
  const server = createHost(name, verify).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  return 'http://127.0.0.1:' + address.port;
}

for (const [name, label, path] of [
  ['learner-context-api', 'demo-context', 'profile'],
  ['module-catalogue-api', 'demo-modules', 'modules'],
  ['study-progress-api', 'demo-progress', 'progress'],
  ['support-request-api', 'demo-support-read', 'support-requests'],
] as const) {
  it(name + ' serves health and its own authenticated endpoint', async (t) => {
    const base = await listen(t, name);
    const health = await fetch(base + '/health');
    assert.deepEqual(await health.json(), { status: 'ok', service: name });
    const response = await fetch(base + '/learners/learner-001/' + path + '?page=1', {
      headers: { Authorization: 'Bearer ' + label, 'X-Request-ID': 'demo-123' },
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('x-request-id'), 'demo-123');
    assert.equal(response.headers.get('x-powered-by'), null);
    assert.equal(((await response.json()) as { learner_id: string }).learner_id, 'learner-001');
  });
}

it('preserves challenges and allowed methods across the HTTP boundary', async (t) => {
  const url = (await listen(t, 'module-catalogue-api')) + '/learners/learner-001/modules';
  const denied = await fetch(url, { headers: { authorization: 'Bearer demo-context' } });
  assert.equal(denied.status, 401);
  assert.match(denied.headers.get('www-authenticate') ?? '', /invalid_token/);
  const wrong = await fetch(url, {
    method: 'PUT',
    headers: { authorization: 'Bearer demo-modules' },
  });
  assert.equal(wrong.status, 405);
  assert.equal(wrong.headers.get('allow'), 'GET');
});

it('keeps the original result and Location on a retried POST', async (t) => {
  const base = await listen(t, 'support-request-api');
  const create = () =>
    fetch(base + '/support-requests', {
      method: 'POST',
      headers: {
        authorization: 'Bearer demo-support',
        'content-type': 'application/json',
        'idempotency-key': 'local-request-01',
        'x-channel': 'LEARNING_PORTAL',
      },
      body: JSON.stringify({
        learner_id: 'learner-001',
        opened_by: 'adviser-example',
        category: 'technical',
        summary: 'Upload failed',
        details: 'Example',
      }),
    });
  const first = await create();
  const second = await create();
  assert.equal(first.status, 201);
  assert.equal(second.status, 201);
  assert.equal(second.headers.get('idempotency-replayed'), 'true');
  assert.match(first.headers.get('location') ?? '', /^\/support-requests\/request-demo-\d{3}$/);
  assert.equal(first.headers.get('location'), second.headers.get('location'));
  assert.deepEqual(await first.json(), await second.json());
});

for (const [status, body] of [
  [400, '{"private":"hidden"'],
  [413, 'hidden'.repeat(6000)],
] as const) {
  it('returns a safe JSON response for parser error ' + status, async (t) => {
    const url = (await listen(t, 'learner-context-api')) + '/sessions';
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    });
    assert.equal(response.status, status);
    const data = (await response.json()) as { error: { request_id: string } };
    assert.ok(data.error.request_id);
    assert.equal(data.error.request_id, response.headers.get('x-request-id'));
    assert.doesNotMatch(JSON.stringify(data), /hidden|stack/i);
  });
}

it('contains unexpected verifier failures without exposing their contents', async (t) => {
  const base = await listen(t, 'module-catalogue-api', async () => {
    throw new Error('private detail');
  });
  const response = await fetch(base + '/learners/learner-001/modules', {
    headers: { authorization: 'Bearer demo-modules' },
  });
  assert.equal(response.status, 500);
  assert.doesNotMatch(await response.text(), /private detail|stack/i);
});
