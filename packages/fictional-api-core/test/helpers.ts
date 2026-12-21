// Shared set-up for the fictional API tests.
//
// The real token verifier arrives with the identity provider in Phase 7.
// Until then the tests use a stand-in: a fixed table of pretend tokens.
// These strings are obviously not tokens, and they only exist in tests.

import {
  createLabStore,
  LEARNER_CONTEXT_AUDIENCE,
  LEARNER_CONTEXT_SCOPES,
  MODULE_CATALOGUE_AUDIENCE,
  MODULE_CATALOGUE_SCOPES,
  STUDY_PROGRESS_AUDIENCE,
  STUDY_PROGRESS_SCOPES,
  SUPPORT_REQUEST_AUDIENCE,
  SUPPORT_REQUEST_SCOPES,
  type ApiDependencies,
  type TokenVerifier,
  type VerifiedToken,
} from '../src/index';

const subject = 'learning-bff';

export const testTokens: Record<string, VerifiedToken> = {
  'test-token-context': {
    subject,
    audience: LEARNER_CONTEXT_AUDIENCE,
    scopes: [LEARNER_CONTEXT_SCOPES.read, LEARNER_CONTEXT_SCOPES.write],
  },
  'test-token-modules': {
    subject,
    audience: MODULE_CATALOGUE_AUDIENCE,
    scopes: [MODULE_CATALOGUE_SCOPES.read],
  },
  'test-token-progress': {
    subject,
    audience: STUDY_PROGRESS_AUDIENCE,
    scopes: [STUDY_PROGRESS_SCOPES.read],
  },
  'test-token-support': {
    subject,
    audience: SUPPORT_REQUEST_AUDIENCE,
    scopes: [SUPPORT_REQUEST_SCOPES.read, SUPPORT_REQUEST_SCOPES.write],
  },
  'test-token-support-read-only': {
    subject,
    audience: SUPPORT_REQUEST_AUDIENCE,
    scopes: [SUPPORT_REQUEST_SCOPES.read],
  },
};

export const FIXED_NOW = '2026-02-01T12:00:00.000Z';

export function createTestDeps(): ApiDependencies & { errors: unknown[] } {
  const verifyToken: TokenVerifier = async (token) => testTokens[token] ?? null;
  const errors: unknown[] = [];
  let counter = 0;

  return {
    store: createLabStore(),
    verifyToken,
    now: () => new Date(FIXED_NOW),
    newId: () => {
      counter += 1;
      return `generated-id-${counter}`;
    },
    reportError: (error) => {
      errors.push(error);
    },
    errors,
  };
}

export function bearer(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}` };
}

/** Reads the `error.code` from an error response body. */
export function errorCode(body: unknown): string | undefined {
  const error = (body as { error?: { code?: string } }).error;
  return error?.code;
}
