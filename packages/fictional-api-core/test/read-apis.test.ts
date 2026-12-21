// Tests for the read-only APIs and the session routes.
// Every successful response is checked against its published contract.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  learnerProfileSchema,
  moduleListSchema,
  sessionContextSchema,
  studyProgressSchema,
} from '@lab/validation';
import {
  createLearnerContextApi,
  createModuleCatalogueApi,
  createStudyProgressApi,
} from '../src/index';
import { bearer, createTestDeps, errorCode, FIXED_NOW } from './helpers';

describe('Module Catalogue API', () => {
  it('lists a learner’s modules in the contract shape', async () => {
    const api = createModuleCatalogueApi(createTestDeps());
    const response = await api.handle({
      method: 'GET',
      path: '/learners/learner-001/modules',
      headers: bearer('test-token-modules'),
    });

    assert.equal(response.status, 200);
    const parsed = moduleListSchema.parse(response.body);
    assert.equal(parsed.items.length, 3);
  });

  it('returns 200 with an empty list for a known learner with no modules', async () => {
    // Risk: the interface showing an error where it should show an empty state.
    const api = createModuleCatalogueApi(createTestDeps());
    const response = await api.handle({
      method: 'GET',
      path: '/learners/learner-003/modules',
      headers: bearer('test-token-modules'),
    });

    assert.equal(response.status, 200);
    assert.deepEqual(moduleListSchema.parse(response.body).items, []);
  });

  it('returns 404 for a well-formed identifier that matches nobody', async () => {
    const api = createModuleCatalogueApi(createTestDeps());
    const response = await api.handle({
      method: 'GET',
      path: '/learners/learner-999/modules',
      headers: bearer('test-token-modules'),
    });

    assert.equal(response.status, 404);
    assert.equal(errorCode(response.body), 'learner_not_found');
  });

  it('returns 400 for a malformed identifier without echoing it back', async () => {
    // Risk: unvalidated input reaching a lookup, and reflected input in errors.
    const api = createModuleCatalogueApi(createTestDeps());
    const response = await api.handle({
      method: 'GET',
      path: '/learners/not-a-learner-id/modules',
      headers: bearer('test-token-modules'),
    });

    assert.equal(response.status, 400);
    assert.equal(errorCode(response.body), 'validation_failed');
    assert.equal(JSON.stringify(response.body).includes('not-a-learner-id'), false);
  });

  it('cannot have its stored data changed through a returned response', async () => {
    // Risk: in demo mode there is no network, so without a copy the caller
    // would hold the API's own objects.
    const api = createModuleCatalogueApi(createTestDeps());
    const request = {
      method: 'GET' as const,
      path: '/learners/learner-001/modules',
      headers: bearer('test-token-modules'),
    };

    const first = moduleListSchema.parse((await api.handle(request)).body);
    const firstResponseBody = (await api.handle(request)).body as { items: { title: string }[] };
    const firstItem = firstResponseBody.items[0];
    assert.ok(firstItem);
    firstItem.title = 'Changed by the caller';

    const second = moduleListSchema.parse((await api.handle(request)).body);
    assert.deepEqual(second, first);
  });
});

describe('Study Progress API', () => {
  it('returns progress in the contract shape', async () => {
    const api = createStudyProgressApi(createTestDeps());
    const response = await api.handle({
      method: 'GET',
      path: '/learners/learner-001/progress',
      headers: bearer('test-token-progress'),
    });

    assert.equal(response.status, 200);
    assert.equal(studyProgressSchema.parse(response.body).items.length, 3);
  });
});

describe('Learner Context API', () => {
  it('returns a learner profile in the contract shape', async () => {
    const api = createLearnerContextApi(createTestDeps());
    const response = await api.handle({
      method: 'GET',
      path: '/learners/learner-001/profile',
      headers: bearer('test-token-context'),
    });

    assert.equal(response.status, 200);
    assert.equal(learnerProfileSchema.parse(response.body).learner_id, 'learner-001');
  });

  it('opens a session, then closes it, then refuses to close it twice', async () => {
    const api = createLearnerContextApi(createTestDeps());
    const headers = bearer('test-token-context');

    const opened = await api.handle({
      method: 'POST',
      path: '/sessions',
      headers,
      body: { adviser_id: 'adviser-example', learner_id: 'learner-002' },
    });
    assert.equal(opened.status, 201);
    const session = sessionContextSchema.parse(opened.body);
    // The fixtures already contain session-demo-001, so the next is 002.
    assert.equal(session.session_id, 'session-demo-002');
    assert.equal(session.opened_at, FIXED_NOW);
    assert.equal(opened.headers['location'], '/sessions/session-demo-002');

    const closed = await api.handle({
      method: 'POST',
      path: '/sessions/session-demo-002/close',
      headers,
    });
    assert.equal(closed.status, 200);
    assert.equal(sessionContextSchema.parse(closed.body).status, 'closed');

    const again = await api.handle({
      method: 'POST',
      path: '/sessions/session-demo-002/close',
      headers,
    });
    assert.equal(again.status, 409);
    assert.equal(errorCode(again.body), 'session_already_closed');
  });

  it('rejects a body with a field the caller is not allowed to set', async () => {
    // Risk: a caller setting server-controlled fields such as status.
    const api = createLearnerContextApi(createTestDeps());
    const response = await api.handle({
      method: 'POST',
      path: '/sessions',
      headers: bearer('test-token-context'),
      body: { adviser_id: 'adviser-example', learner_id: 'learner-002', status: 'closed' },
    });

    assert.equal(response.status, 400);
  });
});
