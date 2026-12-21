import { createTokenService, type Dependencies } from '@lab/bff-core';
import {
  createLabStore,
  createLearnerContextApi,
  createModuleCatalogueApi,
  createStudyProgressApi,
  createSupportRequestApi,
  LEARNER_CONTEXT_AUDIENCE,
  LEARNER_CONTEXT_SCOPES,
  MODULE_CATALOGUE_AUDIENCE,
  MODULE_CATALOGUE_SCOPES,
  STUDY_PROGRESS_AUDIENCE,
  STUDY_PROGRESS_SCOPES,
  SUPPORT_REQUEST_AUDIENCE,
  SUPPORT_REQUEST_SCOPES,
  type VerifiedToken,
} from '@lab/fictional-api-core';
import type { TraceCollector } from '@lab/request-tracing';

const newId = () => crypto.randomUUID();

// No adviser credential reaches a service. Each application label describes
// one audience and one permission, just like the direct local exercise.
const grants = new Map<string, VerifiedToken>();
function register(audience: string, scopes: Record<string, string>) {
  for (const scope of Object.values(scopes)) {
    grants.set('simulation-' + scope, { audience, subject: 'learning-bff', scopes: [scope] });
  }
}
register(LEARNER_CONTEXT_AUDIENCE, LEARNER_CONTEXT_SCOPES);
register(MODULE_CATALOGUE_AUDIENCE, MODULE_CATALOGUE_SCOPES);
register(STUDY_PROGRESS_AUDIENCE, STUDY_PROGRESS_SCOPES);
register(SUPPORT_REQUEST_AUDIENCE, SUPPORT_REQUEST_SCOPES);

export function browserServices(traces: TraceCollector): Dependencies {
  function dependencies() {
    return {
      store: createLabStore(),
      newId,
      now: () => new Date(),
      verifyToken: async (token: string) => grants.get(token) ?? null,
    };
  }
  // One independent fixture store per service, lasting for this page load.
  const services = {
    [LEARNER_CONTEXT_AUDIENCE]: createLearnerContextApi(dependencies()),
    [MODULE_CATALOGUE_AUDIENCE]: createModuleCatalogueApi(dependencies()),
    [STUDY_PROGRESS_AUDIENCE]: createStudyProgressApi(dependencies()),
    [SUPPORT_REQUEST_AUDIENCE]: createSupportRequestApi(dependencies()),
  };
  const getToken = createTokenService(async (audience, scope) => {
    const accessToken = 'simulation-' + scope;
    if (grants.get(accessToken)?.audience !== audience) throw new Error('Unknown simulated grant');
    return { accessToken, expiresAtMs: Date.now() + 60000 };
  }, Date.now);

  return {
    newId,
    nowMs: Date.now,
    getToken,
    async send(audience, request) {
      const { headers, path, method } = request;
      const emit = traces.join(headers['x-correlation-id'] ?? '', headers['x-request-id'] ?? '');
      const start = Date.now();
      const result = await services[audience].handle(request);
      const error =
        result.status >= 400 ? (result.body as { error?: { code?: unknown } })?.error : undefined;
      emit?.(15, {
        method,
        path,
        headers: { authorization: headers.authorization, 'x-channel': headers['x-channel'] },
        durationMs: Date.now() - start,
        statusCode: result.status,
        errorCode: error?.code,
      });
      return {
        status: result.status,
        body: result.status >= 400 ? null : result.body,
        retryAfter: result.headers['retry-after'],
      };
    },
  };
}
