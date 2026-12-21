// Learner Context API: learner profiles and adviser sessions.
//
// Hosts two of the fictional services from the brief, Session Context and
// Learner Profile, in one process. They share an audience and scopes.

import {
  learnerIdSchema,
  openSessionBodySchema,
  sessionIdSchema,
  type SessionContextTransport,
} from '@lab/validation';
import { errorResponse, json } from '../http';
import {
  createApi,
  notFound,
  parseWith,
  type ApiDependencies,
  type FictionalApi,
  type Route,
} from '../pipeline';

export const LEARNER_CONTEXT_AUDIENCE = 'learner-context-api';
export const LEARNER_CONTEXT_SCOPES = {
  read: 'learner-context.read',
  write: 'learner-context.write',
} as const;

const routes: Route[] = [
  {
    method: 'GET',
    pattern: '/learners/:learnerId/profile',
    scope: LEARNER_CONTEXT_SCOPES.read,
    handle({ params, requestId, deps }) {
      // Validate the identifier's format before using it for a lookup.
      // A bad format is the caller's mistake (400). A well-formed identifier
      // that matches nothing is a missing resource (404). Keeping the two
      // apart tells the caller whether to fix their request or their data.
      const learnerId = parseWith(learnerIdSchema, params['learnerId'], requestId, 'path');
      if (!learnerId.ok) return learnerId.response;

      const learner = deps.store.learners.get(learnerId.data);
      if (!learner) {
        return notFound('learner_not_found', 'No learner has that identifier.', requestId);
      }
      return json(200, learner);
    },
  },
  {
    method: 'POST',
    pattern: '/sessions',
    scope: LEARNER_CONTEXT_SCOPES.write,
    handle({ body, requestId, deps }) {
      const parsed = parseWith(openSessionBodySchema, body, requestId, 'body');
      if (!parsed.ok) return parsed.response;

      if (!deps.store.advisers.has(parsed.data.adviser_id)) {
        return notFound('adviser_not_found', 'No adviser has that identifier.', requestId);
      }
      if (!deps.store.learners.has(parsed.data.learner_id)) {
        return notFound('learner_not_found', 'No learner has that identifier.', requestId);
      }

      const session: SessionContextTransport = {
        session_id: deps.store.nextId('session'),
        adviser_id: parsed.data.adviser_id,
        learner_id: parsed.data.learner_id,
        status: 'open',
        opened_at: deps.now().toISOString(),
        closed_at: null,
      };
      deps.store.sessions.set(session.session_id, session);

      // 201 Created, with a Location header saying where the new resource is.
      return json(201, session, { location: `/sessions/${session.session_id}` });
    },
  },
  {
    method: 'GET',
    pattern: '/sessions/:sessionId',
    scope: LEARNER_CONTEXT_SCOPES.read,
    handle({ params, requestId, deps }) {
      const sessionId = parseWith(sessionIdSchema, params['sessionId'], requestId, 'path');
      if (!sessionId.ok) return sessionId.response;

      const session = deps.store.sessions.get(sessionId.data);
      if (!session) {
        return notFound('session_not_found', 'No session has that identifier.', requestId);
      }
      return json(200, session);
    },
  },
  {
    method: 'POST',
    pattern: '/sessions/:sessionId/close',
    scope: LEARNER_CONTEXT_SCOPES.write,
    handle({ params, requestId, deps }) {
      const sessionId = parseWith(sessionIdSchema, params['sessionId'], requestId, 'path');
      if (!sessionId.ok) return sessionId.response;

      const session = deps.store.sessions.get(sessionId.data);
      if (!session) {
        return notFound('session_not_found', 'No session has that identifier.', requestId);
      }

      // 409 Conflict: the request is well-formed and permitted, but it cannot
      // be applied to the resource in its current state.
      if (session.status === 'closed') {
        return errorResponse(
          409,
          'session_already_closed',
          'The session is already closed.',
          requestId,
        );
      }

      session.status = 'closed';
      session.closed_at = deps.now().toISOString();
      return json(200, session);
    },
  },
];

export function createLearnerContextApi(deps: ApiDependencies): FictionalApi {
  return createApi(
    { serviceName: 'learner-context-api', audience: LEARNER_CONTEXT_AUDIENCE, routes },
    deps,
  );
}
