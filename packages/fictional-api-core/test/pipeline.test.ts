// Tests for the checks every fictional API performs before a handler runs.
// Each test names the risk it protects against.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { apiErrorSchema } from '@lab/validation';
import {
  createApi,
  createModuleCatalogueApi,
  json,
  matchPath,
  normaliseHeaders,
} from '../src/index';
import { bearer, createTestDeps, errorCode } from './helpers';

const modulesPath = '/learners/learner-001/modules';

describe('request pipeline', () => {
  it('answers the health check without a token and reveals nothing else', async () => {
    // Risk: a health check that needs credentials cannot be used by Docker,
    // and one that returns configuration leaks it to anyone who asks.
    const api = createModuleCatalogueApi(createTestDeps());
    const response = await api.handle({ method: 'GET', path: '/health', headers: {} });

    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { status: 'ok', service: 'module-catalogue-api' });
  });

  it('returns 401 when there is no token', async () => {
    // Risk: an anonymous caller reading learner data.
    const api = createModuleCatalogueApi(createTestDeps());
    const response = await api.handle({ method: 'GET', path: modulesPath, headers: {} });

    assert.equal(response.status, 401);
    assert.equal(errorCode(response.body), 'invalid_token');
    assert.equal(response.headers['www-authenticate'], 'Bearer');
    // Every error must follow the published error contract.
    assert.equal(apiErrorSchema.safeParse(response.body).success, true);
  });

  it('returns 401 for a token the verifier does not recognise', async () => {
    const api = createModuleCatalogueApi(createTestDeps());
    const response = await api.handle({
      method: 'GET',
      path: modulesPath,
      headers: bearer('not-a-known-token'),
    });

    assert.equal(response.status, 401);
  });

  it('returns 401 for a genuine token issued for a different API', async () => {
    // Risk: a token meant for one API being replayed against another.
    // The token is real and unexpired. Only the audience check stops it.
    const api = createModuleCatalogueApi(createTestDeps());
    const response = await api.handle({
      method: 'GET',
      path: modulesPath,
      headers: bearer('test-token-support'),
    });

    assert.equal(response.status, 401);
    assert.equal(errorCode(response.body), 'invalid_token');
  });

  it('returns 401, not 404, for an unknown path when the caller is anonymous', async () => {
    // Risk: an anonymous caller discovering which routes exist.
    const api = createModuleCatalogueApi(createTestDeps());
    const response = await api.handle({ method: 'GET', path: '/nothing-here', headers: {} });

    assert.equal(response.status, 401);
  });

  it('returns 404 for an unknown path once authenticated', async () => {
    const api = createModuleCatalogueApi(createTestDeps());
    const response = await api.handle({
      method: 'GET',
      path: '/nothing-here',
      headers: bearer('test-token-modules'),
    });

    assert.equal(response.status, 404);
    assert.equal(errorCode(response.body), 'route_not_found');
  });

  it('returns 405 with an Allow header for a known path and the wrong method', async () => {
    const api = createModuleCatalogueApi(createTestDeps());
    const response = await api.handle({
      method: 'DELETE',
      path: modulesPath,
      headers: bearer('test-token-modules'),
    });

    assert.equal(response.status, 405);
    assert.equal(response.headers['allow'], 'GET');
  });

  it('returns 403 when the token is valid but lacks the required scope', async () => {
    // Risk: a read-only client performing writes.
    const deps = createTestDeps();
    const api = createApi(
      {
        serviceName: 'test-api',
        audience: 'support-request-api',
        routes: [
          {
            method: 'POST',
            pattern: '/things',
            scope: 'support-request.write',
            handle: () => json(201, {}),
          },
        ],
      },
      deps,
    );
    const response = await api.handle({
      method: 'POST',
      path: '/things',
      headers: bearer('test-token-support-read-only'),
    });

    assert.equal(response.status, 403);
    assert.equal(errorCode(response.body), 'insufficient_scope');
    assert.match(response.headers['www-authenticate'] ?? '', /insufficient_scope/);
  });

  it('treats header names as case-insensitive', async () => {
    // Risk: working in tests, then failing behind a proxy that changes casing.
    const api = createModuleCatalogueApi(createTestDeps());
    const response = await api.handle({
      method: 'GET',
      path: modulesPath,
      headers: { AUTHORIZATION: 'Bearer test-token-modules', 'X-Request-ID': 'caller-id-1' },
    });

    assert.equal(response.status, 200);
    assert.equal(response.headers['x-request-id'], 'caller-id-1');
  });

  it('generates a request ID when the caller did not send one', async () => {
    const api = createModuleCatalogueApi(createTestDeps());
    const response = await api.handle({
      method: 'GET',
      path: modulesPath,
      headers: bearer('test-token-modules'),
    });

    assert.equal(response.headers['x-request-id'], 'generated-id-1');
  });

  it('turns an unexpected error into a bland 500 and reports it to the host', async () => {
    // Risk: a stack trace or internal message reaching the caller,
    // or the error vanishing without anyone being told.
    const deps = createTestDeps();
    const api = createApi(
      {
        serviceName: 'test-api',
        audience: 'module-catalogue-api',
        routes: [
          {
            method: 'GET',
            pattern: '/explode',
            scope: 'module-catalogue.read',
            handle: () => {
              throw new Error('internal detail that must not leak');
            },
          },
        ],
      },
      deps,
    );
    const response = await api.handle({
      method: 'GET',
      path: '/explode',
      headers: bearer('test-token-modules'),
    });

    assert.equal(response.status, 500);
    assert.equal(errorCode(response.body), 'internal_error');
    assert.equal(JSON.stringify(response.body).includes('internal detail'), false);
    assert.equal(deps.errors.length, 1);
  });
});

describe('matchPath', () => {
  it('captures named segments', () => {
    assert.deepEqual(matchPath('/learners/:learnerId/modules', '/learners/learner-001/modules'), {
      learnerId: 'learner-001',
    });
  });

  it('rejects a path with a different number of segments', () => {
    assert.equal(matchPath('/learners/:learnerId', '/learners/learner-001/modules'), null);
  });

  it('returns null for percent-encoding that cannot be decoded', () => {
    assert.equal(matchPath('/learners/:learnerId', '/learners/%E0%A4%A'), null);
  });
});

describe('normaliseHeaders', () => {
  it('lower-cases names, keeps values, and drops undefined entries', () => {
    assert.deepEqual(normaliseHeaders({ 'X-Channel': 'LEARNING_PORTAL', Accept: undefined }), {
      'x-channel': 'LEARNING_PORTAL',
    });
  });
});
