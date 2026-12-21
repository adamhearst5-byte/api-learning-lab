import type { TraceCollector } from '@lab/request-tracing';
import { randomUUID } from 'node:crypto';
import {
  createLabStore,
  createLearnerContextApi,
  LEARNER_CONTEXT_AUDIENCE,
  LEARNER_CONTEXT_SCOPES,
  createModuleCatalogueApi,
  MODULE_CATALOGUE_AUDIENCE,
  MODULE_CATALOGUE_SCOPES,
  createStudyProgressApi,
  STUDY_PROGRESS_AUDIENCE,
  STUDY_PROGRESS_SCOPES,
  createSupportRequestApi,
  SUPPORT_REQUEST_AUDIENCE,
  SUPPORT_REQUEST_SCOPES,
  type TokenVerifier,
  type VerifiedToken,
} from '@lab/fictional-api-core';
import { createHttpHost } from './host';

export const services = {
  [LEARNER_CONTEXT_AUDIENCE]: { port: 4101, create: createLearnerContextApi },
  [MODULE_CATALOGUE_AUDIENCE]: { port: 4102, create: createModuleCatalogueApi },
  [STUDY_PROGRESS_AUDIENCE]: { port: 4103, create: createStudyProgressApi },
  [SUPPORT_REQUEST_AUDIENCE]: { port: 4104, create: createSupportRequestApi },
};

export type Service = keyof typeof services;

// These public labels model application permissions only in the local exercise.
// Replace this dependency at the host boundary when the identity provider arrives.
const labels = new Map<string, VerifiedToken>();
function register(label: string, audience: Service, scopes: string[]) {
  labels.set(label, { subject: 'learning-bff', audience, scopes });
}
register('demo-context-write', LEARNER_CONTEXT_AUDIENCE, [LEARNER_CONTEXT_SCOPES.write]);
register('demo-context-read', LEARNER_CONTEXT_AUDIENCE, [LEARNER_CONTEXT_SCOPES.read]);
register('demo-context', LEARNER_CONTEXT_AUDIENCE, Object.values(LEARNER_CONTEXT_SCOPES));
register('demo-modules', MODULE_CATALOGUE_AUDIENCE, [MODULE_CATALOGUE_SCOPES.read]);
register('demo-progress', STUDY_PROGRESS_AUDIENCE, [STUDY_PROGRESS_SCOPES.read]);
register('demo-support-write', SUPPORT_REQUEST_AUDIENCE, [SUPPORT_REQUEST_SCOPES.write]);
register('demo-support', SUPPORT_REQUEST_AUDIENCE, Object.values(SUPPORT_REQUEST_SCOPES));
register('demo-support-read', SUPPORT_REQUEST_AUDIENCE, [SUPPORT_REQUEST_SCOPES.read]);

export const verifyLocalLabel: TokenVerifier = async (label) => labels.get(label) ?? null;

export function createHost(name: Service, verifyToken: TokenVerifier, traces?: TraceCollector) {
  return createHttpHost(
    services[name].create({
      store: createLabStore(),
      verifyToken,
      now: () => new Date(),
      newId: randomUUID,
      reportError: (_error, id) => console.error(name, id, 'Handler failed'),
    }),
    traces,
  );
}

export function startLocalApis(selected: string[] = [], traces?: TraceCollector) {
  const names = Object.keys(services) as Service[];
  if (selected.some((name) => !Object.hasOwn(services, name))) {
    throw new Error('Choose a service from ' + names.join(', '));
  }

  console.log('Local exercise only. Public demo labels are enabled. Restart to reset data.');
  for (const name of names) {
    if (selected.length && !selected.includes(name)) continue;
    const { port } = services[name];
    createHost(name, verifyLocalLabel, traces).listen(port, '127.0.0.1', (error) => {
      if (error) {
        console.error('Unable to start', name, 'on port', port);
        process.exit(1);
      }
      console.log(name, 'http://127.0.0.1:' + port + '/health');
    });
  }
}
