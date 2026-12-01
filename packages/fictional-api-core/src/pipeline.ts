// The request pipeline every fictional API shares.
//
// Each incoming request passes through the same ordered checks. The order is
// the lesson: every step answers one question, and an earlier "no" means the
// later questions are never asked.
//
//   1. Is this the health check?            -> answer without authentication
//   2. Is there a bearer token?             -> 401 if not
//   3. Is the token valid, and meant for
//      THIS api (audience)?                 -> 401 if not
//   4. Does this path exist?                -> 404 if not
//   5. Does this path support this method?  -> 405 if not
//   6. Does the token carry the scope this
//      operation needs?                     -> 403 if not
//   7. Run the route handler                -> 2xx, 400, 404, 409, 422 ...
//
// 401 against 403, in one line each:
//   401 Unauthorized: "I do not know who you are." Sending a valid token fixes it.
//   403 Forbidden:    "I know who you are, and the answer is no." Retrying with
//                     the same token will never work.

import type { z } from 'zod';
import {
  errorResponse,
  json,
  normaliseHeaders,
  type HttpMethod,
  type LabRequest,
  type LabResponse,
} from './http';
import { matchPath } from './router';
import type { LabStore } from './store';

/** What an API learns from a token once it has been verified. */
export interface VerifiedToken {
  /** Who the token was issued to. For these APIs that is an application. */
  subject: string;
  /** Which API the token is intended for. */
  audience: string;
  /** What the holder is allowed to do. */
  scopes: readonly string[];
}

/**
 * Checks a bearer token and returns what it says, or null if it is not valid.
 *
 * "Valid" means: the signature is genuine, the issuer is the one this API
 * trusts, and the token has not expired. The real implementation arrives with
 * the identity provider in Phase 7. Passing the verifier in means these APIs
 * can be tested today with a stand-in, and never contain signing logic.
 */
export type TokenVerifier = (token: string) => Promise<VerifiedToken | null>;

/** Everything an API needs from the outside world. */
export interface ApiDependencies {
  store: LabStore;
  verifyToken: TokenVerifier;
  /** The current time. Passed in so tests can fix the clock. */
  now: () => Date;
  /** Makes a new unique identifier, for example a UUID. */
  newId: () => string;
  /** Called with any unexpected error, so it can be logged by the host. */
  reportError?: (error: unknown, requestId: string) => void;
}

export interface RouteContext {
  params: Record<string, string>;
  /** Header names are already lower-cased. */
  headers: Record<string, string>;
  body: unknown;
  requestId: string;
  token: VerifiedToken;
  deps: ApiDependencies;
}

export interface Route {
  method: HttpMethod;
  pattern: string;
  /** The scope a token must carry to use this route. */
  scope: string;
  handle(context: RouteContext): LabResponse | Promise<LabResponse>;
}

export interface ApiDefinition {
  serviceName: string;
  /** Tokens must be issued for exactly this audience. */
  audience: string;
  routes: readonly Route[];
}

export interface FictionalApi {
  serviceName: string;
  audience: string;
  handle(request: LabRequest): Promise<LabResponse>;
}

// One deliberately vague message covers every reason a token was rejected.
// Telling a caller "the signature was fine but it expired 4 seconds ago"
// helps an attacker tune their next attempt. The precise reason belongs in
// the server's own logs, found by request ID.
const INVALID_TOKEN_MESSAGE =
  'The access token is missing, malformed, expired or not intended for this API.';

export function createApi(definition: ApiDefinition, deps: ApiDependencies): FictionalApi {
  async function handle(request: LabRequest): Promise<LabResponse> {
    const headers = normaliseHeaders(request.headers);

    // Reuse the caller's request ID when one was sent, so the caller's logs
    // and this API's logs can be matched up. Otherwise make one.
    const requestId = headers['x-request-id'] ?? deps.newId();
    const withRequestId = (response: LabResponse): LabResponse => ({
      ...response,
      headers: { ...response.headers, 'x-request-id': requestId },
    });

    // Ignore any query string when matching the path.
    const path = request.path.split('?')[0] ?? '/';

    // 1. Health check. No token required, and it reveals nothing beyond
    //    "this process is running": no version, no configuration, no secrets.
    if (request.method === 'GET' && path === '/health') {
      return withRequestId(json(200, { status: 'ok', service: definition.serviceName }));
    }

    // 2. Is there a bearer token?
    //    Authentication runs before routing on purpose. An anonymous caller
    //    gets 401 for every path, real or not, so they cannot map out which
    //    routes exist.
    const authorization = headers['authorization'];
    const bearer = authorization ? /^Bearer ([^\s]+)$/i.exec(authorization) : null;
    if (!bearer?.[1]) {
      return withRequestId(
        errorResponse(401, 'invalid_token', INVALID_TOKEN_MESSAGE, requestId, {
          headers: { 'www-authenticate': 'Bearer' },
        }),
      );
    }

    // 3. Is the token valid, and was it issued for this API?
    //    The audience check is what stops a token issued for the Module
    //    Catalogue API from being replayed against the Support Request API.
    const token = await deps.verifyToken(bearer[1]);
    if (!token || token.audience !== definition.audience) {
      return withRequestId(
        errorResponse(401, 'invalid_token', INVALID_TOKEN_MESSAGE, requestId, {
          headers: { 'www-authenticate': 'Bearer error="invalid_token"' },
        }),
      );
    }

    // 4. Does the path exist?
    const matches = definition.routes
      .map((route) => ({ route, params: matchPath(route.pattern, path) }))
      .filter(
        (match): match is { route: Route; params: Record<string, string> } =>
          match.params !== null,
      );
    if (matches.length === 0) {
      return withRequestId(
        errorResponse(404, 'route_not_found', 'No such resource.', requestId),
      );
    }

    // 5. Does the path support this method?
    const match = matches.find((candidate) => candidate.route.method === request.method);
    if (!match) {
      const allowed = [...new Set(matches.map((candidate) => candidate.route.method))];
      return withRequestId(
        errorResponse(
          405,
          'method_not_allowed',
          'This resource does not support that method.',
          requestId,
          { headers: { allow: allowed.join(', ') } },
        ),
      );
    }

    // 6. Does the token carry the scope this operation needs?
    if (!token.scopes.includes(match.route.scope)) {
      return withRequestId(
        errorResponse(
          403,
          'insufficient_scope',
          'The access token does not grant permission for this operation.',
          requestId,
          {
            headers: {
              'www-authenticate': `Bearer error="insufficient_scope", scope="${match.route.scope}"`,
            },
          },
        ),
      );
    }

    // 7. Run the handler.
    try {
      const response = await match.route.handle({
        params: match.params,
        headers,
        body: request.body,
        requestId,
        token,
        deps,
      });
      return withRequestId(response);
    } catch (error) {
      // Never swallow an unexpected error, and never send its details to the
      // caller. Report it to the host for logging; return a bland 500.
      deps.reportError?.(error, requestId);
      return withRequestId(
        errorResponse(500, 'internal_error', 'An unexpected error occurred.', requestId),
      );
    }
  }

  return { serviceName: definition.serviceName, audience: definition.audience, handle };
}

// ---------------------------------------------------------------------------
// Helpers for route handlers
// ---------------------------------------------------------------------------

export type Parsed<T> = { ok: true; data: T } | { ok: false; response: LabResponse };

/**
 * Validates an untrusted value against a schema.
 *
 * On failure the caller gets a ready-made 400 response that lists which
 * fields were wrong, but never echoes back the rejected values themselves.
 */
export function parseWith<Schema extends z.ZodTypeAny>(
  schema: Schema,
  value: unknown,
  requestId: string,
  what: 'body' | 'path',
): Parsed<z.infer<Schema>> {
  const result = schema.safeParse(value);
  if (result.success) {
    return { ok: true, data: result.data as z.infer<Schema> };
  }
  return {
    ok: false,
    response: errorResponse(
      400,
      'validation_failed',
      `The request ${what} is not valid.`,
      requestId,
      {
        issues: result.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
    ),
  };
}

export function notFound(code: string, message: string, requestId: string): LabResponse {
  return errorResponse(404, code, message, requestId);
}
