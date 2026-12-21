import type { RecordStep } from '@lab/request-tracing';
import {
  LEARNER_CONTEXT_AUDIENCE,
  LEARNER_CONTEXT_SCOPES,
  MODULE_CATALOGUE_AUDIENCE,
  MODULE_CATALOGUE_SCOPES,
  STUDY_PROGRESS_AUDIENCE,
  STUDY_PROGRESS_SCOPES,
  SUPPORT_REQUEST_AUDIENCE,
  SUPPORT_REQUEST_SCOPES,
  type LabRequest,
} from '@lab/fictional-api-core';
import {
  learnerProfileSchema,
  sessionContextSchema,
  notificationListSchema,
  type OpenSessionBody,
  moduleListSchema,
  studyProgressSchema,
  supportRequestListSchema,
  supportRequestSchema,
  type CreateSupportRequestBody,
} from '@lab/validation';
import type { z } from 'zod';

export type Audience =
  | typeof LEARNER_CONTEXT_AUDIENCE
  | typeof MODULE_CATALOGUE_AUDIENCE
  | typeof STUDY_PROGRESS_AUDIENCE
  | typeof SUPPORT_REQUEST_AUDIENCE;
export type Transport = (
  audience: Audience,
  request: LabRequest,
  remainingMs?: number,
) => Promise<{ status: number; body: unknown; retryAfter?: string }>;

export interface Dependencies {
  send: Transport;
  getToken: (
    audience: Audience,
    scope: string,
    rejected?: string,
    report?: (decision: string) => void,
  ) => Promise<string>;
  nowMs?: () => number;
  newId: () => string;
}

export interface Caller {
  trace?: RecordStep;
  adviserId: string;
  assignedLearners: readonly string[];
  scopes: readonly string[];
  channel?: string;
  correlationId: string;
}

// These messages are constants. Never pass a downstream body or thrown message
// to a learner. The GraphQL host also sanitises unexpected errors.
const messages = {
  RATE_LIMITED: 'Too many requests. Please wait before trying again.',
  TIMEOUT: 'A service took too long to respond.',
  BAD_USER_INPUT: 'Check the supplied fields.',
  FORBIDDEN: 'This operation is not permitted.',
  NOT_FOUND: 'The requested resource was not found.',
  CONFLICT: 'The change conflicts with an earlier request.',
  INVALID_RESPONSE: 'A service returned unexpected data.',
  SERVICE_UNAVAILABLE: 'A required service is unavailable.',
  APPLICATION_AUTH_FAILED: 'A service rejected the application token.',
};

export class LabError extends Error {
  constructor(
    readonly code: keyof typeof messages,
    readonly retryAfterSeconds?: number,
  ) {
    super(messages[code]);
  }
}

export function createClient(deps: Dependencies, caller: Caller) {
  async function request<T>(
    audience: Audience,
    scope: string,
    path: string,
    schema: z.ZodType<T>,
    write?: { method?: 'PATCH' | 'POST'; body?: unknown; key?: string; created?: boolean },
  ): Promise<T> {
    const end = (deps.nowMs?.() ?? 0) + 3000;
    const trace = caller.trace;
    const method = write ? (write.method ?? 'POST') : 'GET';
    const call = { target: audience, method, path };
    trace?.(10, call);
    async function attempt(rejected?: string): Promise<T> {
      const number = rejected === undefined ? 1 : 2;
      const grant = { target: audience, scope, attempt: number };
      const start = Date.now();
      let token: string;
      try {
        token = await deps.getToken(audience, scope, rejected, (decision) =>
          trace?.(11, { ...grant, decision }),
        );
      } catch (error) {
        trace?.(12, { ...grant, durationMs: Date.now() - start, errorCode: 'SERVICE_UNAVAILABLE' });
        throw error;
      }
      trace?.(12, { ...grant, durationMs: Date.now() - start });
      const remaining = end - (deps.nowMs?.() ?? 0);
      if (remaining <= 0) throw new LabError('TIMEOUT');
      const requestId = deps.newId();
      const headers = {
        authorization: 'Bearer ' + token,
        'x-correlation-id': caller.correlationId,
        'x-request-id': requestId,
        'x-channel': caller.channel,
        ...(write?.body !== undefined && { 'content-type': 'application/json' }),
        ...(write?.key && { 'idempotency-key': write.key }),
      };
      const hop = { ...call, requestId, attempt: number };
      const sent = Date.now();
      trace?.(13, { ...hop, headers });
      let statusCode: number | undefined;
      try {
        const response = await deps.send(
          audience,
          { path, method, headers, body: write?.body },
          remaining,
        );
        statusCode = response.status;
        const result = validate(response);
        trace?.(17, { ...hop, statusCode, decision: 'valid', durationMs: Date.now() - sent });
        return result;
      } catch (error) {
        trace?.(17, {
          ...hop,
          statusCode,
          durationMs: Date.now() - sent,
          errorCode: error instanceof LabError ? error.code : 'SERVICE_UNAVAILABLE',
        });
        // A mutation may have succeeded before the reply was lost.
        if (statusCode === 401 && !write && number === 1) return attempt(token);
        throw error;
      }
    }
    function validate(response: Awaited<ReturnType<Transport>>) {
      switch (response.status) {
        case 504:
          throw new LabError('TIMEOUT');
        case 429: {
          const value = response.retryAfter;
          throw new LabError(
            'RATE_LIMITED',
            value && /^\d{1,6}$/.test(value) ? Number(value) : undefined,
          );
        }
        case 400:
          throw new LabError('BAD_USER_INPUT');
        case 401:
          throw new LabError('APPLICATION_AUTH_FAILED');
        case 403:
          throw new LabError('FORBIDDEN');
        case 404:
          throw new LabError('NOT_FOUND');
        case 409:
        case 422:
          throw new LabError('CONFLICT');
      }
      if (response.status !== (write?.created ? 201 : 200))
        throw new LabError('SERVICE_UNAVAILABLE');
      const parsed = schema.safeParse(response.body);
      if (!parsed.success) throw new LabError('INVALID_RESPONSE');
      return parsed.data;
    }
    try {
      return await attempt();
    } catch (error) {
      if (error instanceof LabError) throw error;
      throw new LabError('SERVICE_UNAVAILABLE');
    }
  }

  return {
    session: (id: string) =>
      request(
        LEARNER_CONTEXT_AUDIENCE,
        LEARNER_CONTEXT_SCOPES.read,
        '/sessions/' + id,
        sessionContextSchema,
      ),
    openSession: (body: OpenSessionBody) =>
      request(
        LEARNER_CONTEXT_AUDIENCE,
        LEARNER_CONTEXT_SCOPES.write,
        '/sessions',
        sessionContextSchema,
        { body, created: true },
      ),
    closeSession: (id: string) =>
      request(
        LEARNER_CONTEXT_AUDIENCE,
        LEARNER_CONTEXT_SCOPES.write,
        '/sessions/' + id + '/close',
        sessionContextSchema,
        {},
      ),
    ticket: (id: string) =>
      request(
        SUPPORT_REQUEST_AUDIENCE,
        SUPPORT_REQUEST_SCOPES.read,
        '/support-requests/' + id,
        supportRequestSchema,
      ),
    notifications: (id: string) =>
      request(
        SUPPORT_REQUEST_AUDIENCE,
        SUPPORT_REQUEST_SCOPES.read,
        '/support-requests/' + id + '/notifications',
        notificationListSchema,
      ),
    change: (id: string, action: 'update' | 'close' | 'escalate', body: unknown) =>
      request(
        SUPPORT_REQUEST_AUDIENCE,
        SUPPORT_REQUEST_SCOPES.write,
        '/support-requests/' + id + (action === 'update' ? '' : '/' + action),
        supportRequestSchema,
        { method: action === 'update' ? 'PATCH' : 'POST', body },
      ),
    profile: (id: string) =>
      request(
        LEARNER_CONTEXT_AUDIENCE,
        LEARNER_CONTEXT_SCOPES.read,
        '/learners/' + id + '/profile',
        learnerProfileSchema,
      ),
    modules: (id: string) =>
      request(
        MODULE_CATALOGUE_AUDIENCE,
        MODULE_CATALOGUE_SCOPES.read,
        '/learners/' + id + '/modules',
        moduleListSchema,
      ),
    progress: (id: string) =>
      request(
        STUDY_PROGRESS_AUDIENCE,
        STUDY_PROGRESS_SCOPES.read,
        '/learners/' + id + '/progress',
        studyProgressSchema,
      ),
    support: (id: string) =>
      request(
        SUPPORT_REQUEST_AUDIENCE,
        SUPPORT_REQUEST_SCOPES.read,
        '/learners/' + id + '/support-requests',
        supportRequestListSchema,
      ),
    create: (body: CreateSupportRequestBody, key: string) =>
      request(
        SUPPORT_REQUEST_AUDIENCE,
        SUPPORT_REQUEST_SCOPES.write,
        '/support-requests',
        supportRequestSchema,
        { body, key, created: true },
      ),
  };
}
