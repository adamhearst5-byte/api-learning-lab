import { stages } from './stages';

const operations =
  'ReadProfile ReadProgramme ReadModules LearnerOverview Notifications CreateRequest UpdateRequest EscalateRequest CloseRequest OpenSession AdviserSession CloseSession learnerProfile studyModules studyProgress supportRequests notifications session createSupportRequest updateSupportRequest escalateSupportRequest closeSupportRequest openSession closeSession query mutation'.split(
    ' ',
  );
const codes =
  'GRAPHQL_PARSE_FAILED GRAPHQL_VALIDATION_FAILED BAD_USER_INPUT BAD_REQUEST INTERNAL_SERVER_ERROR UNAUTHENTICATED FORBIDDEN TIMEOUT RATE_LIMITED INVALID_RESPONSE SERVICE_UNAVAILABLE APPLICATION_AUTH_FAILED CONFLICT NOT_FOUND REQUEST_FAILED GRAPHQL_ERROR adviser_not_found channel_not_permitted idempotency_key_reused insufficient_scope internal_error invalid_header invalid_token learner_not_found method_not_allowed missing_header route_not_found session_already_closed session_not_found support_request_already_escalated support_request_closed support_request_not_found validation_failed invalid_json body_too_large unsupported_encoding'.split(
    ' ',
  );
const decisions =
  'network cached acquired renewed shared reused allowed denied valid partial failed received adviser reader'.split(
    ' ',
  );
const scopes =
  'portal.read portal.write learner-context.read learner-context.write module-catalogue.read study-progress.read support-request.read support-request.write'.split(
    ' ',
  );
const audiences =
  'learner-context-api module-catalogue-api study-progress-api support-request-api'.split(' ');
export function isId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);
}
function allowed(value: unknown, choices: string[]) {
  return typeof value === 'string' && choices.includes(value) ? value : undefined;
}
export function safeCode(value: unknown) {
  return allowed(value, codes) ?? 'UNKNOWN_ERROR';
}
function route(path?: string) {
  if (!path) return;
  const template = path.replace(/^\/(learners|support-requests|sessions)\/[^/]+/, '/$1/:id');
  if (
    /^\/(graphql|learners\/:id\/(profile|modules|progress|support-requests)|sessions(\/:id(\/close)?)?|support-requests(\/:id(\/(notifications|close|escalate))?)?)$/.test(
      template,
    )
  )
    return template;
}
function count(n?: number) {
  return typeof n === 'number' && Number.isFinite(n)
    ? Math.max(0, Math.min(Math.round(n), 999999))
    : undefined;
}

export interface Details {
  requestId?: string;
  nextRequestId?: string;
  operation?: string;
  target?: string;
  attempt?: number;
  method?: string;
  path?: string;
  headers?: Record<string, string | undefined>;
  check?: 'scope' | 'assignment' | 'session owner';
  scope?: string;
  durationMs?: number;
  decision?: string;
  inputCount?: number;
  outputCount?: number;
  statusCode?: number;
  errorCode?: unknown;
  errors?: number;
}
export type RecordStep = (stage: number, details?: Details) => void;
export type TraceEvent = ReturnType<typeof event>;
export interface Trace {
  events: TraceEvent[];
  truncated: boolean;
}

// Project onto a closed vocabulary. Never spread an input object, URL, body,
// arbitrary error message or header into an event.
export function event(
  correlationId: string,
  stage: number,
  d: Details = {},
  timestamp = Date.now(),
) {
  const info = stages[stage - 1];
  if (!info || !isId(correlationId)) throw new Error('Invalid trace coordinates');
  const h = d.headers;
  const errorCode = d.errorCode == null ? undefined : safeCode(d.errorCode);
  const statusCode = count(d.statusCode);
  return {
    ...info,
    stage,
    traceId: correlationId,
    correlationId,
    timestamp,
    durationMs: count(d.durationMs) ?? 0,
    requestId: isId(d.requestId) ? d.requestId : undefined,
    nextRequestId: isId(d.nextRequestId) ? d.nextRequestId : undefined,
    operation: allowed(d.operation, operations),
    target: allowed(d.target, audiences),
    attempt: count(d.attempt),
    statusCode,
    errorCode,
    status: errorCode || (statusCode ?? 0) >= 400 || d.errors ? 'error' : 'ok',
    safeInput: {
      method: allowed(d.method, ['GET', 'POST', 'PATCH']),
      path: route(d.path),
      scope: allowed(d.scope, scopes),
      check: allowed(d.check, ['scope', 'assignment', 'session owner']),
      fields: count(d.inputCount),
    },
    safeOutput: {
      decision: allowed(d.decision, decisions),
      items: count(d.outputCount),
      errors: count(d.errors),
    },
    safeHeaders: h
      ? {
          authorization: h.authorization ? 'Bearer [REDACTED]' : undefined,
          'x-channel':
            h['x-channel'] === 'LEARNING_PORTAL'
              ? 'LEARNING_PORTAL'
              : h['x-channel']
                ? '[OTHER]'
                : '[MISSING]',
          'idempotency-key': h['idempotency-key'] ? '[REDACTED]' : undefined,
        }
      : undefined,
  };
}
