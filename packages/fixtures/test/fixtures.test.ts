// The fixtures are hand-written, so nothing stops a typo putting them out of
// step with the contracts. These tests do.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  adviserSchema,
  learnerProfileSchema,
  sessionContextSchema,
  studyModuleSchema,
  studyProgressItemSchema,
  supportRequestSchema,
} from '@lab/validation';
import { fixtures } from '../src/index';

describe('fixtures', () => {
  it('match the transport contracts', () => {
    for (const adviser of fixtures.advisers) adviserSchema.parse(adviser);
    for (const learner of fixtures.learners) learnerProfileSchema.parse(learner);
    for (const session of fixtures.sessions) sessionContextSchema.parse(session);
    for (const request of fixtures.supportRequests) supportRequestSchema.parse(request);
    for (const modules of Object.values(fixtures.modulesByLearner)) {
      for (const module of modules) studyModuleSchema.parse(module);
    }
    for (const items of Object.values(fixtures.progressByLearner)) {
      for (const item of items) studyProgressItemSchema.parse(item);
    }
  });

  it('only refer to learners, advisers and modules that exist', () => {
    const learnerIds = new Set(fixtures.learners.map((learner) => learner.learner_id));
    const adviserIds = new Set(fixtures.advisers.map((adviser) => adviser.adviser_id));

    for (const session of fixtures.sessions) {
      assert.ok(learnerIds.has(session.learner_id), session.session_id);
      assert.ok(adviserIds.has(session.adviser_id), session.session_id);
    }
    for (const request of fixtures.supportRequests) {
      assert.ok(learnerIds.has(request.learner_id), request.request_id);
      assert.ok(adviserIds.has(request.opened_by), request.request_id);
    }
    for (const [learnerId, items] of Object.entries(fixtures.progressByLearner)) {
      assert.ok(learnerIds.has(learnerId), learnerId);
      const moduleIds = new Set(
        (fixtures.modulesByLearner[learnerId] ?? []).map((module) => module.module_id),
      );
      for (const item of items) {
        assert.ok(moduleIds.has(item.module_id), `${learnerId} ${item.module_id}`);
      }
    }
  });

  it('give every learner an entry for modules and progress, even if empty', () => {
    for (const learner of fixtures.learners) {
      assert.ok(fixtures.modulesByLearner[learner.learner_id], learner.learner_id);
      assert.ok(fixtures.progressByLearner[learner.learner_id], learner.learner_id);
    }
  });

  it('use only the reserved .example domain for email addresses', () => {
    // .example can never be registered, so no address here can be real.
    for (const learner of fixtures.learners) {
      assert.match(learner.email, /@learning\.example$/);
    }
  });
});
