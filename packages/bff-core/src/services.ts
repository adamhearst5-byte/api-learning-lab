import type {
  LearnerProfileTransport,
  SessionContextTransport,
  StudyModuleTransport,
  StudyProgressItemTransport,
  SupportRequestTransport,
  CreateSupportRequestBody,
} from '@lab/validation';
import { createClient, LabError, type Caller, type Dependencies } from './client';

function mapProfile(row: LearnerProfileTransport) {
  return {
    learnerId: row.learner_id,
    displayName: row.display_name,
    email: row.email,
    programme: row.programme.title,
    yearOfStudy: row.year_of_study,
    status: row.status,
  };
}
function mapModule(row: StudyModuleTransport) {
  return {
    moduleId: row.module_id,
    title: row.title,
    level: row.level,
    credits: row.credit_value,
    delivery: row.delivery,
    enrolmentStatus: row.enrolment_status,
  };
}
function mapProgress(row: StudyProgressItemTransport) {
  // The transport accepts larger non-negative counts than GraphQL Int.
  // The REST schema already enforces submitted <= total.
  if (row.assessments_total > 2147483647) throw new LabError('INVALID_RESPONSE');
  return {
    moduleId: row.module_id,
    percentComplete: row.percent_complete,
    assessmentsSubmitted: row.assessments_submitted,
    assessmentsTotal: row.assessments_total,
    lastActivityAt: row.last_activity_at,
  };
}
function mapSupport(row: SupportRequestTransport) {
  return {
    requestId: row.request_id,
    learnerId: row.learner_id,
    openedBy: row.opened_by,
    summary: row.summary,
    details: row.details,
    category: row.category,
    status: row.status,
    priority: row.priority,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    closedAt: row.closed_at,
    resolution: row.resolution,
  };
}

// A structurally valid response can still belong to the wrong learner.
function forLearner<T extends { learner_id: string }>(id: string, row: T): T {
  if (row.learner_id !== id) throw new LabError('INVALID_RESPONSE');
  return row;
}

export function createServices(deps: Dependencies, caller: Caller) {
  const client = createClient(deps, caller);
  function requireAssignment(learner: string) {
    const allowed = caller.assignedLearners.includes(learner);
    caller.trace?.(9, {
      check: 'assignment',
      decision: allowed ? 'allowed' : 'denied',
      errorCode: allowed ? undefined : 'FORBIDDEN',
    });
    if (!allowed) throw new LabError('FORBIDDEN');
  }
  function mapSession(row: SessionContextTransport, id?: string) {
    if (id && row.session_id !== id) throw new LabError('INVALID_RESPONSE');
    // A session lookup only supplies a session ID. Check the returned owner
    // and current assignment before exposing the row or issuing a close.
    const owned = row.adviser_id === caller.adviserId;
    caller.trace?.(9, {
      check: 'session owner',
      decision: owned ? 'allowed' : 'denied',
      errorCode: owned ? undefined : 'FORBIDDEN',
    });
    if (!owned) throw new LabError('FORBIDDEN');
    requireAssignment(row.learner_id);
    return {
      sessionId: row.session_id,
      learnerId: row.learner_id,
      adviserId: row.adviser_id,
      status: row.status,
      openedAt: row.opened_at,
      closedAt: row.closed_at,
    };
  }
  async function ticket(learner: string, id: string) {
    requireAssignment(learner);
    const row = await client.ticket(id);
    if (row.request_id !== id) throw new LabError('INVALID_RESPONSE');
    if (row.learner_id !== learner) throw new LabError('NOT_FOUND');
    return row;
  }
  return {
    async openSession(learner: string) {
      requireAssignment(learner);
      const row = await client.openSession({ learner_id: learner, adviser_id: caller.adviserId });
      return mapSession(forLearner(learner, row));
    },
    async session(id: string) {
      return mapSession(await client.session(id), id);
    },
    async closeSession(id: string) {
      const current = mapSession(await client.session(id), id);
      if (current.status === 'closed') throw new LabError('CONFLICT');
      return mapSession(forLearner(current.learnerId, await client.closeSession(id)), id);
    },
    async notifications(learner: string, id: string) {
      await ticket(learner, id);
      const result = await client.notifications(id);
      if (result.request_id !== id || result.items.some((item) => item.request_id !== id))
        throw new LabError('INVALID_RESPONSE');
      return result.items.map((item) => ({
        notificationId: item.notification_id,
        requestId: id,
        kind: item.kind,
        createdAt: item.created_at,
      }));
    },
    async change(
      learner: string,
      id: string,
      action: 'update' | 'escalate' | 'close',
      body: unknown,
    ) {
      const row = await ticket(learner, id);
      if (row.status === 'closed' || (action === 'escalate' && row.status === 'escalated'))
        throw new LabError('CONFLICT');
      const result = await client.change(id, action, body);
      if (result.request_id !== id) throw new LabError('INVALID_RESPONSE');
      return mapSupport(forLearner(learner, result));
    },
    async profile(id: string) {
      requireAssignment(id);
      return mapProfile(forLearner(id, await client.profile(id)));
    },
    async modules(id: string) {
      requireAssignment(id);
      return forLearner(id, await client.modules(id)).items.map(mapModule);
    },
    async progress(id: string) {
      requireAssignment(id);
      return forLearner(id, await client.progress(id)).items.map(mapProgress);
    },
    async support(id: string) {
      requireAssignment(id);
      return forLearner(id, await client.support(id)).items.map((row) =>
        mapSupport(forLearner(id, row)),
      );
    },
    async create(body: CreateSupportRequestBody, key: string) {
      requireAssignment(body.learner_id);
      const result = await client.create(body, key);
      if (result.opened_by !== caller.adviserId) throw new LabError('INVALID_RESPONSE');
      return mapSupport(forLearner(body.learner_id, result));
    },
  };
}
