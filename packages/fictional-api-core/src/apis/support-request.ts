// Support Request API: create, read, update, escalate and close support
// requests. Also hosts the Notification routes.
//
// This is the only fictional API with write operations, so it is where three
// ideas that only matter for writes are taught:
//
//   - Idempotency: making "create" safe to retry.
//   - State rules: what 409 Conflict is for.
//   - Business headers: a request can be authenticated and authorised and
//     still be refused because of the context it arrived in.

import {
  closeSupportRequestBodySchema,
  createSupportRequestBodySchema,
  escalateSupportRequestBodySchema,
  learnerIdSchema,
  supportRequestIdSchema,
  updateSupportRequestBodySchema,
  type NotificationListTransport,
  type NotificationTransport,
  type SupportRequestListTransport,
  type SupportRequestTransport,
} from '@lab/validation';
import { errorResponse, json, type LabResponse } from '../http';
import {
  createApi,
  notFound,
  parseWith,
  type ApiDependencies,
  type FictionalApi,
  type Parsed,
  type Route,
  type RouteContext,
} from '../pipeline';

export const SUPPORT_REQUEST_AUDIENCE = 'support-request-api';
export const SUPPORT_REQUEST_SCOPES = {
  read: 'support-request.read',
  write: 'support-request.write',
} as const;

// ---------------------------------------------------------------------------
// X-Channel
// ---------------------------------------------------------------------------
// X-Channel is a fictional business header naming the application the
// request came through. This API only accepts writes from these channels.
//
// Two different failures, two different status codes:
//   - Header absent        -> 400. The request is incomplete.
//   - Header present, but
//     not a permitted one  -> 403. The request is complete and understood,
//                             and the answer is no.
//
// Other API designers make other choices here, which is why a status code
// alone never tells you which rule you broke. Read the error code as well.

const CHANNELS_PERMITTED_TO_WRITE: readonly string[] = ['LEARNING_PORTAL', 'ADVISER_DESK'];

function checkChannel(context: RouteContext): LabResponse | null {
  const channel = context.headers['x-channel'];
  if (channel === undefined) {
    return errorResponse(
      400,
      'missing_header',
      'The X-Channel header is required for this operation.',
      context.requestId,
    );
  }
  // The header NAME was matched case-insensitively. The VALUE is compared
  // exactly: `learning_portal` is not `LEARNING_PORTAL`.
  if (!CHANNELS_PERMITTED_TO_WRITE.includes(channel)) {
    return errorResponse(
      403,
      'channel_not_permitted',
      'This channel is not permitted to perform this operation.',
      context.requestId,
    );
  }
  return null;
}

// ---------------------------------------------------------------------------
// Shared lookups
// ---------------------------------------------------------------------------

function findRequest(context: RouteContext): Parsed<SupportRequestTransport> {
  const requestId = parseWith(
    supportRequestIdSchema,
    context.params['requestId'],
    context.requestId,
    'path',
  );
  if (!requestId.ok) return requestId;

  const found = context.deps.store.supportRequests.get(requestId.data);
  if (!found) {
    return {
      ok: false,
      response: notFound(
        'support_request_not_found',
        'No support request has that identifier.',
        context.requestId,
      ),
    };
  }
  return { ok: true, data: found };
}

function closedConflict(context: RouteContext): LabResponse {
  return errorResponse(
    409,
    'support_request_closed',
    'A closed support request cannot be changed.',
    context.requestId,
  );
}

function recordNotification(
  deps: ApiDependencies,
  requestId: string,
  kind: NotificationTransport['kind'],
): void {
  deps.store.notifications.push({
    notification_id: deps.store.nextId('notification'),
    request_id: requestId,
    kind,
    created_at: deps.now().toISOString(),
  });
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

const routes: Route[] = [
  {
    method: 'GET',
    pattern: '/learners/:learnerId/support-requests',
    scope: SUPPORT_REQUEST_SCOPES.read,
    handle({ params, requestId, deps }) {
      const learnerId = parseWith(learnerIdSchema, params['learnerId'], requestId, 'path');
      if (!learnerId.ok) return learnerId.response;

      if (!deps.store.learners.has(learnerId.data)) {
        return notFound('learner_not_found', 'No learner has that identifier.', requestId);
      }

      const items = [...deps.store.supportRequests.values()]
        .filter((request) => request.learner_id === learnerId.data)
        // Newest first. ISO 8601 timestamps in UTC sort correctly as text.
        .sort((a, b) => b.created_at.localeCompare(a.created_at));

      const body: SupportRequestListTransport = { learner_id: learnerId.data, items };
      return json(200, body);
    },
  },
  {
    method: 'GET',
    pattern: '/support-requests/:requestId',
    scope: SUPPORT_REQUEST_SCOPES.read,
    handle(context) {
      const found = findRequest(context);
      return found.ok ? json(200, found.data) : found.response;
    },
  },
  {
    method: 'POST',
    pattern: '/support-requests',
    scope: SUPPORT_REQUEST_SCOPES.write,
    handle(context) {
      const { headers, body, requestId, deps } = context;

      const channelProblem = checkChannel(context);
      if (channelProblem) return channelProblem;

      // --- Idempotency ----------------------------------------------------
      // The problem: the caller sends "create", the API creates the request,
      // and the response is lost on the way back (a timeout, a dropped
      // connection). The caller cannot tell "never arrived" from "arrived,
      // reply lost". If it retries, a naive API creates a second request.
      //
      // The fix: the caller invents a unique key for the operation and sends
      // the SAME key on every retry. The API remembers each key and what it
      // answered. A repeat of a known key gets the original answer back and
      // creates nothing new.
      const key = headers['idempotency-key'];
      if (key === undefined) {
        return errorResponse(
          400,
          'missing_header',
          'The Idempotency-Key header is required for this operation.',
          requestId,
        );
      }
      if (!/^[A-Za-z0-9-]{8,64}$/.test(key)) {
        return errorResponse(
          400,
          'invalid_header',
          'The Idempotency-Key header must be 8 to 64 letters, digits or hyphens.',
          requestId,
        );
      }

      const parsed = parseWith(createSupportRequestBodySchema, body, requestId, 'body');
      if (!parsed.ok) return parsed.response;

      // The parsed body always has its fields in schema order, so this text
      // is the same for two bodies that mean the same thing.
      const fingerprint = JSON.stringify(parsed.data);
      const previous = deps.store.idempotency.get(key);
      if (previous) {
        if (previous.fingerprint !== fingerprint) {
          // Same key, different request. That is a caller bug (a key reused
          // for a new operation), and silently replaying the old answer
          // would hide it.
          return errorResponse(
            422,
            'idempotency_key_reused',
            'This Idempotency-Key was already used with a different request body.',
            requestId,
          );
        }
        return {
          ...previous.response,
          headers: { ...previous.response.headers, 'idempotency-replayed': 'true' },
        };
      }

      if (!deps.store.learners.has(parsed.data.learner_id)) {
        return notFound('learner_not_found', 'No learner has that identifier.', requestId);
      }
      if (!deps.store.advisers.has(parsed.data.opened_by)) {
        return notFound('adviser_not_found', 'No adviser has that identifier.', requestId);
      }

      const now = deps.now().toISOString();
      const created: SupportRequestTransport = {
        request_id: deps.store.nextId('request'),
        learner_id: parsed.data.learner_id,
        opened_by: parsed.data.opened_by,
        category: parsed.data.category,
        summary: parsed.data.summary,
        details: parsed.data.details,
        status: 'open',
        priority: 'normal',
        created_at: now,
        updated_at: now,
        closed_at: null,
        resolution: null,
      };
      deps.store.supportRequests.set(created.request_id, created);

      // json() copies the body, so the remembered response is a snapshot.
      // Later updates to the request do not change what a replay returns.
      const response = json(201, created, {
        location: `/support-requests/${created.request_id}`,
      });
      deps.store.idempotency.set(key, { fingerprint, response });
      return response;
    },
  },
  {
    method: 'PATCH',
    pattern: '/support-requests/:requestId',
    scope: SUPPORT_REQUEST_SCOPES.write,
    handle(context) {
      const channelProblem = checkChannel(context);
      if (channelProblem) return channelProblem;

      const found = findRequest(context);
      if (!found.ok) return found.response;

      const parsed = parseWith(
        updateSupportRequestBodySchema,
        context.body,
        context.requestId,
        'body',
      );
      if (!parsed.ok) return parsed.response;

      if (found.data.status === 'closed') return closedConflict(context);

      // PATCH changes only the fields that were sent.
      if (parsed.data.summary !== undefined) found.data.summary = parsed.data.summary;
      if (parsed.data.details !== undefined) found.data.details = parsed.data.details;
      found.data.updated_at = context.deps.now().toISOString();
      return json(200, found.data);
    },
  },
  {
    method: 'POST',
    pattern: '/support-requests/:requestId/escalate',
    scope: SUPPORT_REQUEST_SCOPES.write,
    handle(context) {
      const channelProblem = checkChannel(context);
      if (channelProblem) return channelProblem;

      const found = findRequest(context);
      if (!found.ok) return found.response;

      const parsed = parseWith(
        escalateSupportRequestBodySchema,
        context.body,
        context.requestId,
        'body',
      );
      if (!parsed.ok) return parsed.response;

      if (found.data.status === 'closed') return closedConflict(context);
      if (found.data.status === 'escalated') {
        return errorResponse(
          409,
          'support_request_already_escalated',
          'The support request has already been escalated.',
          context.requestId,
        );
      }

      found.data.status = 'escalated';
      found.data.priority = 'high';
      found.data.updated_at = context.deps.now().toISOString();
      recordNotification(context.deps, found.data.request_id, 'escalation');
      return json(200, found.data);
    },
  },
  {
    method: 'POST',
    pattern: '/support-requests/:requestId/close',
    scope: SUPPORT_REQUEST_SCOPES.write,
    handle(context) {
      const channelProblem = checkChannel(context);
      if (channelProblem) return channelProblem;

      const found = findRequest(context);
      if (!found.ok) return found.response;

      const parsed = parseWith(
        closeSupportRequestBodySchema,
        context.body,
        context.requestId,
        'body',
      );
      if (!parsed.ok) return parsed.response;

      if (found.data.status === 'closed') return closedConflict(context);

      const now = context.deps.now().toISOString();
      found.data.status = 'closed';
      found.data.resolution = parsed.data.resolution;
      found.data.closed_at = now;
      found.data.updated_at = now;
      recordNotification(context.deps, found.data.request_id, 'closure');
      return json(200, found.data);
    },
  },
  {
    method: 'GET',
    pattern: '/support-requests/:requestId/notifications',
    scope: SUPPORT_REQUEST_SCOPES.read,
    handle(context) {
      const found = findRequest(context);
      if (!found.ok) return found.response;

      const body: NotificationListTransport = {
        request_id: found.data.request_id,
        items: context.deps.store.notifications.filter(
          (notification) => notification.request_id === found.data.request_id,
        ),
      };
      return json(200, body);
    },
  },
];

export function createSupportRequestApi(deps: ApiDependencies): FictionalApi {
  return createApi(
    { serviceName: 'support-request-api', audience: SUPPORT_REQUEST_AUDIENCE, routes },
    deps,
  );
}
