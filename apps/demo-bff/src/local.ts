import { randomUUID } from 'node:crypto';
import { services, verifyLocalLabel } from '@lab/local-apis';
import {
  createTokenService,
  type Audience,
  type Dependencies,
  type Transport,
} from '@lab/bff-core';

// Keep addresses under host control. No GraphQL argument supplies a URL.
export function httpTransport(origin: (name: Audience) => string): Transport {
  return async (name, request) => {
    const headers = new Headers();
    for (const [key, value] of Object.entries(request.headers)) {
      if (value !== undefined) headers.set(key, value);
    }
    const response = await fetch(origin(name) + request.path, {
      method: request.method,
      headers,
      body: request.body === undefined ? undefined : JSON.stringify(request.body),
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
    });
    // Only successful responses have a transport contract we need to read.
    if (!response.ok) {
      await response.body?.cancel();
      return { status: response.status, body: null };
    }
    return { status: response.status, body: await response.json().catch(() => null) };
  };
}

const grants: Record<string, string> = {
  'learner-context.read': 'demo-context-read',
  'module-catalogue.read': 'demo-modules',
  'support-request.read': 'demo-support-read',
  'support-request.write': 'demo-support-write',
};

export function localDependencies(
  send: Transport = httpTransport((name) => 'http://127.0.0.1:' + services[name].port),
): Dependencies {
  const getToken = createTokenService(async (audience, scope) => {
    const label = grants[scope];
    const grant = label && (await verifyLocalLabel(label));
    if (!grant || grant.audience !== audience || !grant.scopes.includes(scope))
      throw new Error('No local grant.');
    return { accessToken: label, expiresAtMs: Date.now() + 60000 };
  }, Date.now);
  return { send, getToken, newId: randomUUID };
}
