// Public surface of the fictional API core.
//
// Four fictional REST APIs, written with no web framework, so the same code
// can sit behind Express in the full local lab and inside a service worker
// in the GitHub Pages demo.

export { errorResponse, json, normaliseHeaders } from './http';
export type { ErrorIssue, HttpMethod, LabRequest, LabResponse } from './http';

export { matchPath } from './router';

export { createLabStore } from './store';
export type { IdempotencyRecord, LabStore } from './store';

export { createApi, parseWith } from './pipeline';
export type {
  ApiDefinition,
  ApiDependencies,
  FictionalApi,
  Route,
  RouteContext,
  TokenVerifier,
  VerifiedToken,
} from './pipeline';

export {
  createLearnerContextApi,
  LEARNER_CONTEXT_AUDIENCE,
  LEARNER_CONTEXT_SCOPES,
} from './apis/learner-context';
export {
  createModuleCatalogueApi,
  MODULE_CATALOGUE_AUDIENCE,
  MODULE_CATALOGUE_SCOPES,
} from './apis/module-catalogue';
export {
  createStudyProgressApi,
  STUDY_PROGRESS_AUDIENCE,
  STUDY_PROGRESS_SCOPES,
} from './apis/study-progress';
export {
  createSupportRequestApi,
  SUPPORT_REQUEST_AUDIENCE,
  SUPPORT_REQUEST_SCOPES,
} from './apis/support-request';
