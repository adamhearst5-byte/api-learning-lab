import { randomUUID } from 'node:crypto';
import { services, verifyLocalLabel } from '@lab/local-apis';
import {
  LabError,
  createTokenService,
  type Audience,
  type Dependencies,
  type Transport,
} from '@lab/bff-core';

// Keep addresses under host control. No GraphQL argument supplies a URL.
export function httpTransport(origin: (name: Audience) => string): Transport {
  return async (name, request, remainingMs = 3000) => {
    const headers = new Headers();
    for (const [key, value] of Object.entries(request.headers)) {
      if (value !== undefined) headers.set(key, value);
    }
    const signal = AbortSignal.timeout(Math.min(3000, remainingMs));
    try {
      const response = await fetch(origin(name) + request.path, {
        method: request.method,
        headers,
        body: request.body === undefined ? undefined : JSON.stringify(request.body),
        redirect: 'error',
        signal,
      });
      // Only successful responses have a transport contract we need to read.
      if (!response.ok) {
        await response.body?.cancel();
        const raw = response.headers.get('retry-after');
        let retryAfter: string | undefined;
        if (raw && /^\d{1,6}$/.test(raw)) retryAfter = raw;
        else if (raw && raw.endsWith(' GMT') && Number.isFinite(Date.parse(raw)))
          retryAfter = String(Math.max(0, Math.ceil((Date.parse(raw) - Date.now()) / 1000)));
        return { status: response.status, body: null, retryAfter };
      }
      return {
        status: response.status,
        body: await response.json().catch((error) => {
          if (error instanceof SyntaxError) return null;
          throw error;
        }),
      };
    } catch (error) {
      if (signal.aborted) throw new LabError('TIMEOUT');
      throw error;
    }
  };
}

const grants: Record<string, string> = {
  'learner-context.write': 'demo-context-write',
  'learner-context.read': 'demo-context-read',
  'module-catalogue.read': 'demo-modules',
  'study-progress.read': 'demo-progress',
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
  return { send, getToken, newId: randomUUID, nowMs: Date.now };
}
