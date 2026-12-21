import { it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { event, TraceCollector } from '../src/index';

it('builds bounded events from safe projections even with credential-shaped inputs', () => {
  const token = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJjYW5hcnkifQ.syntheticSignature';
  const details = {
    authorization: 'Bearer ' + token,
    cookie: token,
    'x-channel': token,
    'idempotency-key': token,
  };
  const item = event(randomUUID(), 13, {
    headers: details,
    operation: token,
    requestId: token,
    errorCode: token,
    path: '/learners/' + token + '/modules',
    scope: token,
    method: 'x'.repeat(50000),
    decision: token,
    target: token,
  });
  const text = JSON.stringify(item);
  for (const part of token.split('.')) assert.ok(!text.includes(part));
  assert.ok(text.length < 1500);
  assert.equal(item.safeInput.path, '/learners/:id/modules');
  assert.equal(item.safeHeaders?.authorization, 'Bearer [REDACTED]');
  assert.ok(!text.includes('cookie'));
});

it('expires, evicts and caps traces and consumes hop invitations once', () => {
  let now = 0;
  const store = new TraceCollector(() => now, 2, 50, 2);
  const id = randomUUID(),
    hop = randomUUID();
  const emit = store.start('owner', id, randomUUID())!;
  emit(13, { requestId: hop });
  assert.equal(store.start('owner', id, randomUUID()), undefined);
  assert.equal(store.join(randomUUID(), hop), undefined);
  store.join(id, hop)!(15, { statusCode: 200 });
  assert.equal(store.join(id, hop), undefined);
  emit(17);
  assert.equal(store.read('owner', id)?.events.length, 2);
  assert.equal(store.read('owner', id)?.truncated, true);
  store.start('other', id, randomUUID())!(4);
  const last = randomUUID();
  store.start('owner', last, randomUUID())!(4);
  assert.equal(store.read('owner', id), undefined);
  assert.equal(store.read('other', id)?.events.length, 1);
  now = 50;
  assert.equal(store.read('owner', last), undefined);
});
