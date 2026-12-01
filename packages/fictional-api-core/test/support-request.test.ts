// Tests for the Support Request API: idempotency, state rules and X-Channel.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  notificationListSchema,
  supportRequestListSchema,
  supportRequestSchema,
} from '@lab/validation';
import { createSupportRequestApi, type LabRequest } from '../src/index';
import { bearer, createTestDeps, errorCode } from './helpers';

const writeHeaders = {
  ...bearer('test-token-support'),
  'x-channel': 'LEARNING_PORTAL',
};

const validBody = {
  learner_id: 'learner-001',
  opened_by: 'adviser-example',
  category: 'technical',
  summary: 'Cannot upload coursework',
  details: 'Upload fails at 90 percent.',
};

function createRequest(key: string, body: unknown = validBody): LabRequest {
  return {
    method: 'POST',
    path: '/support-requests',
    headers: { ...writeHeaders, 'idempotency-key': key },
    body,
  };
}

describe('Support Request API: reading', () => {
  it('lists a learner’s requests newest first', async () => {
    const api = createSupportRequestApi(createTestDeps());
    const response = await api.handle({
      method: 'GET',
      path: '/learners/learner-001/support-requests',
      headers: bearer('test-token-support-read-only'),
    });

    assert.equal(response.status, 200);
    const ids = supportRequestListSchema.parse(response.body).items.map((item) => item.request_id);
    assert.deepEqual(ids, ['request-demo-001', 'request-demo-002']);
  });

  it('returns 404 for a request that does not exist', async () => {
    const api = createSupportRequestApi(createTestDeps());
    const response = await api.handle({
      method: 'GET',
      path: '/support-requests/request-demo-999',
      headers: bearer('test-token-support-read-only'),
    });

    assert.equal(response.status, 404);
    assert.equal(errorCode(response.body), 'support_request_not_found');
  });
});

describe('Support Request API: creating and idempotency', () => {
  it('creates a request with server-chosen identifier, status and priority', async () => {
    const api = createSupportRequestApi(createTestDeps());
    const response = await api.handle(createRequest('create-key-0001'));

    assert.equal(response.status, 201);
    const created = supportRequestSchema.parse(response.body);
    assert.equal(created.request_id, 'request-demo-004');
    assert.equal(created.status, 'open');
    assert.equal(created.priority, 'normal');
    assert.equal(response.headers['location'], '/support-requests/request-demo-004');
  });

  it('requires an Idempotency-Key', async () => {
    const api = createSupportRequestApi(createTestDeps());
    const response = await api.handle({
      method: 'POST',
      path: '/support-requests',
      headers: writeHeaders,
      body: validBody,
    });

    assert.equal(response.status, 400);
    assert.equal(errorCode(response.body), 'missing_header');
  });

  it('replays the original response when the same key and body are sent again', async () => {
    // Risk: a retry after a lost response creating a duplicate request.
    const deps = createTestDeps();
    const api = createSupportRequestApi(deps);

    const first = await api.handle(createRequest('retry-key-0001'));
    const second = await api.handle(createRequest('retry-key-0001'));

    assert.equal(second.status, 201);
    assert.deepEqual(second.body, first.body);
    assert.equal(second.headers['idempotency-replayed'], 'true');
    assert.equal(first.headers['idempotency-replayed'], undefined);
    // Three requests in the fixtures plus exactly one new one.
    assert.equal(deps.store.supportRequests.size, 4);
  });

  it('replays the original response even after the request has since changed', async () => {
    // Risk: a replay returning different data from the first answer.
    const api = createSupportRequestApi(createTestDeps());
    const first = await api.handle(createRequest('retry-key-0002'));

    await api.handle({
      method: 'PATCH',
      path: '/support-requests/request-demo-004',
      headers: writeHeaders,
      body: { summary: 'Edited afterwards' },
    });

    const replay = await api.handle(createRequest('retry-key-0002'));
    assert.deepEqual(replay.body, first.body);
  });

  it('returns 422 when a key is reused with a different body', async () => {
    // Risk: a caller bug being hidden by a silent replay.
    const api = createSupportRequestApi(createTestDeps());
    await api.handle(createRequest('reused-key-0001'));
    const response = await api.handle(
      createRequest('reused-key-0001', { ...validBody, summary: 'A different request' }),
    );

    assert.equal(response.status, 422);
    assert.equal(errorCode(response.body), 'idempotency_key_reused');
  });

  it('creates separate requests for separate keys', async () => {
    const deps = createTestDeps();
    const api = createSupportRequestApi(deps);
    await api.handle(createRequest('separate-key-01'));
    await api.handle(createRequest('separate-key-02'));

    assert.equal(deps.store.supportRequests.size, 5);
  });

  it('rejects an invalid body and lists the fields without echoing values', async () => {
    const api = createSupportRequestApi(createTestDeps());
    const response = await api.handle(
      createRequest('invalid-body-01', { ...validBody, summary: '', category: 'made-up-category' }),
    );

    assert.equal(response.status, 400);
    const body = response.body as { error: { issues: { path: string }[] } };
    assert.deepEqual(body.error.issues.map((issue) => issue.path).sort(), ['category', 'summary']);
  });
});

describe('Support Request API: X-Channel', () => {
  it('returns 400 when the header is missing', async () => {
    const api = createSupportRequestApi(createTestDeps());
    const response = await api.handle({
      method: 'POST',
      path: '/support-requests',
      headers: { ...bearer('test-token-support'), 'idempotency-key': 'channel-key-001' },
      body: validBody,
    });

    assert.equal(response.status, 400);
    assert.equal(errorCode(response.body), 'missing_header');
  });

  it('returns 403 when the channel is not permitted to write', async () => {
    // The token is valid and has the write scope. The refusal is about the
    // context of the request, not about who is asking.
    const api = createSupportRequestApi(createTestDeps());
    const response = await api.handle({
      method: 'POST',
      path: '/support-requests',
      headers: {
        ...bearer('test-token-support'),
        'x-channel': 'UNKNOWN_CHANNEL',
        'idempotency-key': 'channel-key-002',
      },
      body: validBody,
    });

    assert.equal(response.status, 403);
    assert.equal(errorCode(response.body), 'channel_not_permitted');
  });

  it('compares the header value exactly, including case', async () => {
    const api = createSupportRequestApi(createTestDeps());
    const response = await api.handle({
      method: 'POST',
      path: '/support-requests',
      headers: {
        ...bearer('test-token-support'),
        'X-Channel': 'learning_portal',
        'idempotency-key': 'channel-key-003',
      },
      body: validBody,
    });

    assert.equal(response.status, 403);
  });

  it('does not require the header for reads', async () => {
    const api = createSupportRequestApi(createTestDeps());
    const response = await api.handle({
      method: 'GET',
      path: '/support-requests/request-demo-001',
      headers: bearer('test-token-support-read-only'),
    });

    assert.equal(response.status, 200);
  });
});

describe('Support Request API: scope', () => {
  it('returns 403 insufficient_scope when a read-only token attempts a write', async () => {
    const api = createSupportRequestApi(createTestDeps());
    const response = await api.handle({
      method: 'POST',
      path: '/support-requests/request-demo-001/escalate',
      headers: { ...bearer('test-token-support-read-only'), 'x-channel': 'LEARNING_PORTAL' },
      body: { reason: 'Needs a decision' },
    });

    assert.equal(response.status, 403);
    assert.equal(errorCode(response.body), 'insufficient_scope');
  });
});

describe('Support Request API: state rules', () => {
  it('escalates an open request, raises its priority and records a notification', async () => {
    const api = createSupportRequestApi(createTestDeps());
    const response = await api.handle({
      method: 'POST',
      path: '/support-requests/request-demo-001/escalate',
      headers: writeHeaders,
      body: { reason: 'Needs a timetable decision' },
    });

    assert.equal(response.status, 200);
    const escalated = supportRequestSchema.parse(response.body);
    assert.equal(escalated.status, 'escalated');
    assert.equal(escalated.priority, 'high');

    const notifications = await api.handle({
      method: 'GET',
      path: '/support-requests/request-demo-001/notifications',
      headers: bearer('test-token-support-read-only'),
    });
    const list = notificationListSchema.parse(notifications.body);
    assert.equal(list.items.length, 1);
    assert.equal(list.items[0]?.kind, 'escalation');
  });

  it('returns 409 when escalating a request that is already escalated', async () => {
    const api = createSupportRequestApi(createTestDeps());
    const response = await api.handle({
      method: 'POST',
      path: '/support-requests/request-demo-003/escalate',
      headers: writeHeaders,
      body: { reason: 'Again' },
    });

    assert.equal(response.status, 409);
    assert.equal(errorCode(response.body), 'support_request_already_escalated');
  });

  it('returns 409 for any change to a closed request', async () => {
    const api = createSupportRequestApi(createTestDeps());
    const attempts: LabRequest[] = [
      {
        method: 'PATCH',
        path: '/support-requests/request-demo-002',
        headers: writeHeaders,
        body: { summary: 'New summary' },
      },
      {
        method: 'POST',
        path: '/support-requests/request-demo-002/escalate',
        headers: writeHeaders,
        body: { reason: 'Reopen' },
      },
      {
        method: 'POST',
        path: '/support-requests/request-demo-002/close',
        headers: writeHeaders,
        body: { resolution: 'Closed twice' },
      },
    ];

    for (const attempt of attempts) {
      const response = await api.handle(attempt);
      assert.equal(response.status, 409, `${attempt.method} ${attempt.path}`);
      assert.equal(errorCode(response.body), 'support_request_closed');
    }
  });

  it('closes a request and records the resolution and closing time', async () => {
    const api = createSupportRequestApi(createTestDeps());
    const response = await api.handle({
      method: 'POST',
      path: '/support-requests/request-demo-001/close',
      headers: writeHeaders,
      body: { resolution: 'Tutorial moved to Thursday.' },
    });

    assert.equal(response.status, 200);
    const closed = supportRequestSchema.parse(response.body);
    assert.equal(closed.status, 'closed');
    assert.equal(closed.resolution, 'Tutorial moved to Thursday.');
    assert.notEqual(closed.closed_at, null);
  });

  it('updates only the fields that were sent', async () => {
    const api = createSupportRequestApi(createTestDeps());
    const response = await api.handle({
      method: 'PATCH',
      path: '/support-requests/request-demo-001',
      headers: writeHeaders,
      body: { summary: 'Tutorial clashes with the Tuesday lab' },
    });

    assert.equal(response.status, 200);
    const updated = supportRequestSchema.parse(response.body);
    assert.equal(updated.summary, 'Tutorial clashes with the Tuesday lab');
    assert.equal(updated.details, 'The Tuesday tutorial overlaps the second half of the lab.');
  });

  it('rejects an update with nothing to change', async () => {
    const api = createSupportRequestApi(createTestDeps());
    const response = await api.handle({
      method: 'PATCH',
      path: '/support-requests/request-demo-001',
      headers: writeHeaders,
      body: {},
    });

    assert.equal(response.status, 400);
  });
});

describe('store isolation', () => {
  it('gives every API instance created from fresh dependencies its own data', async () => {
    // Risk: one test (or one demo session) leaking state into another.
    const first = createSupportRequestApi(createTestDeps());
    await first.handle(createRequest('isolation-key-1'));

    const second = createSupportRequestApi(createTestDeps());
    const response = await second.handle({
      method: 'GET',
      path: '/support-requests/request-demo-004',
      headers: bearer('test-token-support-read-only'),
    });

    assert.equal(response.status, 404);
  });
});
