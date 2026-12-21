// Tests for the transport contracts.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createSupportRequestBodySchema,
  learnerIdSchema,
  sessionContextSchema,
  studyProgressItemSchema,
  updateSupportRequestBodySchema,
} from '../src/index';

describe('identifiers', () => {
  it('accept the synthetic format', () => {
    assert.equal(learnerIdSchema.safeParse('learner-001').success, true);
  });

  it('reject anything else, including path traversal', () => {
    // Risk: an identifier from a URL being used to reach something else.
    for (const value of ['learner-1', 'LEARNER-001', '../learner-001', 'learner-001/extra', '']) {
      assert.equal(learnerIdSchema.safeParse(value).success, false, value);
    }
  });
});

describe('request bodies', () => {
  const valid = {
    learner_id: 'learner-001',
    opened_by: 'adviser-example',
    category: 'technical',
    summary: '  Needs help  ',
    details: '',
  };

  it('trim surrounding whitespace from text fields', () => {
    assert.equal(createSupportRequestBodySchema.parse(valid).summary, 'Needs help');
  });

  it('reject a summary that is only whitespace', () => {
    assert.equal(
      createSupportRequestBodySchema.safeParse({ ...valid, summary: '   ' }).success,
      false,
    );
  });

  it('reject unknown fields instead of dropping them silently', () => {
    // Risk: a caller believing they set a field the API ignored.
    assert.equal(
      createSupportRequestBodySchema.safeParse({ ...valid, priority: 'high' }).success,
      false,
    );
  });

  it('require at least one field in an update', () => {
    assert.equal(updateSupportRequestBodySchema.safeParse({}).success, false);
    assert.equal(updateSupportRequestBodySchema.safeParse({ details: 'More' }).success, true);
  });
});

describe('response contracts', () => {
  it('reject a rule that spans two fields', () => {
    // A TypeScript type would accept this object. The schema does not.
    const result = studyProgressItemSchema.safeParse({
      module_id: 'module-ts-101',
      percent_complete: 50,
      assessments_submitted: 4,
      assessments_total: 3,
      last_activity_at: null,
    });
    assert.equal(result.success, false);
  });

  it('distinguish null from missing', () => {
    // Risk: treating "not told" as "known to be empty".
    const session = {
      session_id: 'session-demo-001',
      adviser_id: 'adviser-example',
      learner_id: 'learner-001',
      status: 'open',
      opened_at: '2026-01-15T09:30:00.000Z',
    };
    assert.equal(sessionContextSchema.safeParse(session).success, false);
    assert.equal(sessionContextSchema.safeParse({ ...session, closed_at: null }).success, true);
  });

  it('reject a timestamp that is not an ISO 8601 UTC instant', () => {
    const result = sessionContextSchema.safeParse({
      session_id: 'session-demo-001',
      adviser_id: 'adviser-example',
      learner_id: 'learner-001',
      status: 'open',
      opened_at: '15/01/2026 09:30',
      closed_at: null,
    });
    assert.equal(result.success, false);
  });
});
