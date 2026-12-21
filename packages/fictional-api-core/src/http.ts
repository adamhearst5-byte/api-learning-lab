// A minimal, framework-free description of an HTTP exchange.
//
// The fictional APIs are written against these two shapes instead of against
// Express. That is what lets the same handler code run in two places:
//
//   - Full local lab: an Express adapter converts a real HTTP request into a
//     LabRequest, calls the API, and writes the LabResponse back to the socket.
//   - GitHub Pages demo: a service worker builds a LabRequest in the browser
//     and calls the same API in-process. No server is involved.

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

export interface LabRequest {
  /** A client can send any method. Only routes are restricted to HttpMethod. */
  method: string;
  /** Path only, for example /learners/learner-001/modules. */
  path: string;
  headers: Readonly<Record<string, string | undefined>>;
  /** Already-parsed JSON body, or undefined when there is none. */
  body?: unknown;
}

export interface LabResponse {
  status: number;
  headers: Record<string, string>;
  body: unknown;
}

/**
 * Lower-cases every header name.
 *
 * HTTP header names are case-insensitive: `X-Channel`, `x-channel` and
 * `X-CHANNEL` are the same header. Code that looks a header up by one exact
 * spelling works in testing and then fails when a proxy rewrites the casing.
 * Normalising once, at the edge, removes that whole class of bug.
 *
 * Header *values* are left alone. Whether a value is case-sensitive depends
 * on the header: a bearer token is, a content type mostly is not.
 */
export function normaliseHeaders(
  headers: Readonly<Record<string, string | undefined>>,
): Record<string, string> {
  const normalised: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    if (value !== undefined) {
      normalised[name.toLowerCase()] = value;
    }
  }
  return normalised;
}

/**
 * Builds a JSON response.
 *
 * The body is copied through JSON on the way out. A real API serialises its
 * response onto the network, so the caller can never hold a reference to the
 * API's internal objects. In demo mode there is no network, and without this
 * copy a caller could change the API's stored data just by editing the object
 * it was handed. Copying keeps both modes behaving the same way.
 */
export function json(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): LabResponse {
  return {
    status,
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.parse(JSON.stringify(body)) as unknown,
  };
}

export interface ErrorIssue {
  path: string;
  message: string;
}

/**
 * Builds an error response in the one shape every fictional API uses.
 *
 * The message is written for a person and deliberately says little. It never
 * includes stack traces, internal names or the value that was rejected.
 * The request ID is what connects this response to the detailed server log.
 */
export function errorResponse(
  status: number,
  code: string,
  message: string,
  requestId: string,
  options: { headers?: Record<string, string>; issues?: ErrorIssue[] } = {},
): LabResponse {
  return json(
    status,
    {
      error: {
        code,
        message,
        request_id: requestId,
        ...(options.issues ? { issues: options.issues } : {}),
      },
    },
    options.headers,
  );
}
