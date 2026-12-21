import {
  LEARNER_CONTEXT_AUDIENCE,
  LEARNER_CONTEXT_SCOPES,
  MODULE_CATALOGUE_AUDIENCE,
  MODULE_CATALOGUE_SCOPES,
  SUPPORT_REQUEST_AUDIENCE,
  SUPPORT_REQUEST_SCOPES,
  type LabRequest,
} from '@lab/fictional-api-core';
import {
  learnerProfileSchema,
  moduleListSchema,
  supportRequestListSchema,
  supportRequestSchema,
  type CreateSupportRequestBody,
} from '@lab/validation';
import type { z } from 'zod';

export type Audience =
  | typeof LEARNER_CONTEXT_AUDIENCE
  | typeof MODULE_CATALOGUE_AUDIENCE
  | typeof SUPPORT_REQUEST_AUDIENCE;
export type Transport = (
  audience: Audience,
  request: LabRequest,
) => Promise<{ status: number; body: unknown }>;

export interface Dependencies {
  send: Transport;
  getToken: (audience: Audience, scope: string) => Promise<string>;
  newId: () => string;
}

export interface Caller {
  adviserId: string;
  scopes: readonly string[];
  channel?: string;
  correlationId: string;
}

// These messages are constants. Never pass a downstream body or thrown message
// to a learner. The GraphQL host also sanitises unexpected errors.
const messages = {
  BAD_USER_INPUT: 'Check the supplied fields.',
  FORBIDDEN: 'This operation is not permitted.',
  NOT_FOUND: 'The requested resource was not found.',
  CONFLICT: 'The change conflicts with an earlier request.',
  INVALID_RESPONSE: 'A service returned unexpected data.',
  SERVICE_UNAVAILABLE: 'A required service is unavailable.',
  APPLICATION_AUTH_FAILED: 'A service rejected the application token.',
};

export class LabError extends Error {
  constructor(readonly code: keyof typeof messages) {
    super(messages[code]);
  }
}

export function createClient(deps: Dependencies, caller: Caller) {
  async function request<T>(
    audience: Audience,
    scope: string,
    path: string,
    schema: z.ZodType<T>,
    write?: { body: CreateSupportRequestBody; key: string },
  ): Promise<T> {
    let response;
    try {
      const token = await deps.getToken(audience, scope);
      // No automatic retries. A timed-out POST may already have succeeded.
      response = await deps.send(audience, {
        path,
        method: write ? 'POST' : 'GET',
        headers: {
          authorization: 'Bearer ' + token,
          'x-correlation-id': caller.correlationId,
          'x-request-id': deps.newId(),
          'x-channel': caller.channel,
          ...(write && { 'idempotency-key': write.key, 'content-type': 'application/json' }),
        },
        body: write?.body,
      });
    } catch {
      throw new LabError('SERVICE_UNAVAILABLE');
    }
    switch (response.status) {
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
    if (response.status !== (write ? 201 : 200)) throw new LabError('SERVICE_UNAVAILABLE');
    const parsed = schema.safeParse(response.body);
    if (!parsed.success) throw new LabError('INVALID_RESPONSE');
    return parsed.data;
  }

  return {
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
        { body, key },
      ),
  };
}
