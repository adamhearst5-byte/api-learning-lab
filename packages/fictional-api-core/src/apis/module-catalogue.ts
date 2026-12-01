// Module Catalogue API: the study modules a learner is enrolled on.

import { learnerIdSchema, type ModuleListTransport } from '@lab/validation';
import { json } from '../http';
import {
  createApi,
  notFound,
  parseWith,
  type ApiDependencies,
  type FictionalApi,
  type Route,
} from '../pipeline';

export const MODULE_CATALOGUE_AUDIENCE = 'module-catalogue-api';
export const MODULE_CATALOGUE_SCOPES = { read: 'module-catalogue.read' } as const;

const routes: Route[] = [
  {
    method: 'GET',
    pattern: '/learners/:learnerId/modules',
    scope: MODULE_CATALOGUE_SCOPES.read,
    handle({ params, requestId, deps }) {
      const learnerId = parseWith(learnerIdSchema, params['learnerId'], requestId, 'path');
      if (!learnerId.ok) return learnerId.response;

      // An unknown learner is 404. A known learner with no modules is 200
      // with an empty list. The caller needs to tell those two apart:
      // one means "you asked about nobody", the other "nothing to show".
      const modules = deps.store.modulesByLearner.get(learnerId.data);
      if (!modules) {
        return notFound('learner_not_found', 'No learner has that identifier.', requestId);
      }

      const body: ModuleListTransport = { learner_id: learnerId.data, items: modules };
      return json(200, body);
    },
  },
];

export function createModuleCatalogueApi(deps: ApiDependencies): FictionalApi {
  return createApi(
    { serviceName: 'module-catalogue-api', audience: MODULE_CATALOGUE_AUDIENCE, routes },
    deps,
  );
}
