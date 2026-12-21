import type {
  LearnerProfileTransport,
  StudyModuleTransport,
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
  };
}

// A structurally valid response can still belong to the wrong learner.
function forLearner<T extends { learner_id: string }>(id: string, row: T): T {
  if (row.learner_id !== id) throw new LabError('INVALID_RESPONSE');
  return row;
}

export function createServices(deps: Dependencies, caller: Caller) {
  const client = createClient(deps, caller);
  return {
    async profile(id: string) {
      return mapProfile(forLearner(id, await client.profile(id)));
    },
    async modules(id: string) {
      return forLearner(id, await client.modules(id)).items.map(mapModule);
    },
    async support(id: string) {
      return forLearner(id, await client.support(id)).items.map((row) =>
        mapSupport(forLearner(id, row)),
      );
    },
    async create(body: CreateSupportRequestBody, key: string) {
      const result = await client.create(body, key);
      if (result.opened_by !== caller.adviserId) throw new LabError('INVALID_RESPONSE');
      return mapSupport(forLearner(body.learner_id, result));
    },
  };
}
