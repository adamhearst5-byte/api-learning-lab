// Study Progress API: how far a learner has got through each module.
//
// This API is complete and running. What does NOT exist yet is any code in
// the Learning BFF that calls it. Building that integration, end to end, is
// the Phase 17 exercise. Everything you need to know about the contract is
// in this file and in the schemas in @lab/validation.

import { learnerIdSchema, type StudyProgressTransport } from '@lab/validation';
import { json } from '../http';
import {
  createApi,
  notFound,
  parseWith,
  type ApiDependencies,
  type FictionalApi,
  type Route,
} from '../pipeline';

export const STUDY_PROGRESS_AUDIENCE = 'study-progress-api';
export const STUDY_PROGRESS_SCOPES = { read: 'study-progress.read' } as const;

const routes: Route[] = [
  {
    method: 'GET',
    pattern: '/learners/:learnerId/progress',
    scope: STUDY_PROGRESS_SCOPES.read,
    handle({ params, requestId, deps }) {
      const learnerId = parseWith(learnerIdSchema, params['learnerId'], requestId, 'path');
      if (!learnerId.ok) return learnerId.response;

      const items = deps.store.progressByLearner.get(learnerId.data);
      if (!items) {
        return notFound('learner_not_found', 'No learner has that identifier.', requestId);
      }

      const body: StudyProgressTransport = { learner_id: learnerId.data, items };
      return json(200, body);
    },
  },
];

export function createStudyProgressApi(deps: ApiDependencies): FictionalApi {
  return createApi(
    { serviceName: 'study-progress-api', audience: STUDY_PROGRESS_AUDIENCE, routes },
    deps,
  );
}
