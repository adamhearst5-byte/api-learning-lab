// Transport contracts for the fictional downstream REST APIs.
//
// "Transport" means the exact JSON that travels over HTTP. These schemas are
// the single written-down agreement between each fictional API and its
// callers. Three things use them:
//
//   1. The fictional APIs, to validate request bodies they receive.
//   2. The Learning BFF, to validate responses before trusting them.
//   3. The tests and the GitHub Pages demo, so neither can drift.
//
// Why runtime validation when TypeScript already has types?
// A TypeScript type is a promise made at compile time. A downstream response
// arrives at run time, from another program, and can break that promise:
// a renamed field, a null where a string was expected, an HTML error page.
// TypeScript cannot see any of that. A Zod schema checks the real value and
// only then hands back a typed object.
//
// Naming: transport fields use snake_case on purpose. The BFF's domain model
// uses camelCase, so the mapper between them has visible work to do and a
// transport type can never be passed off as a domain type by accident.

import { z } from 'zod';

// ---------------------------------------------------------------------------
// Identifiers
// ---------------------------------------------------------------------------
// Every identifier has a strict, obviously synthetic format. A strict format
// means a path such as /learners/../../etc is rejected before any lookup.

export const learnerIdSchema = z.string().regex(/^learner-\d{3}$/, 'Expected learner-NNN');
export const adviserIdSchema = z
  .string()
  .regex(/^adviser-[a-z0-9]{3,20}$/, 'Expected adviser-xxx');
export const moduleIdSchema = z
  .string()
  .regex(/^module-[a-z]{2,6}-\d{3}$/, 'Expected module-xx-NNN');
export const sessionIdSchema = z
  .string()
  .regex(/^session-demo-\d{3}$/, 'Expected session-demo-NNN');
export const supportRequestIdSchema = z
  .string()
  .regex(/^request-demo-\d{3}$/, 'Expected request-demo-NNN');
export const notificationIdSchema = z
  .string()
  .regex(/^notification-demo-\d{3}$/, 'Expected notification-demo-NNN');

/** An instant in time, always UTC, for example 2026-01-15T09:30:00.000Z. */
const timestampSchema = z.string().datetime();

/** A calendar date with no time, for example 2025-09-22. */
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------
// Every fictional API returns errors in this one shape. `code` is for
// programs (stable, safe to branch on). `message` is for people and may be
// reworded at any time, so code must never match against it.

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    request_id: z.string(),
    // Present only for validation failures: which fields were wrong.
    issues: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
  }),
});
export type ApiErrorTransport = z.infer<typeof apiErrorSchema>;

// ---------------------------------------------------------------------------
// Learner Context API: advisers, learner profiles and sessions
// ---------------------------------------------------------------------------

export const adviserSchema = z.object({
  adviser_id: adviserIdSchema,
  display_name: z.string().min(1),
});
export type AdviserTransport = z.infer<typeof adviserSchema>;

export const learnerProfileSchema = z.object({
  learner_id: learnerIdSchema,
  display_name: z.string().min(1),
  email: z.string().email(),
  programme: z.object({
    code: z.string().min(1),
    title: z.string().min(1),
  }),
  year_of_study: z.number().int().min(1).max(6),
  enrolled_on: dateSchema,
  status: z.enum(['active', 'paused', 'withdrawn']),
});
export type LearnerProfileTransport = z.infer<typeof learnerProfileSchema>;

export const sessionContextSchema = z.object({
  session_id: sessionIdSchema,
  adviser_id: adviserIdSchema,
  learner_id: learnerIdSchema,
  status: z.enum(['open', 'closed']),
  opened_at: timestampSchema,
  // null, not missing: "we know it has not been closed" is different from
  // "we were not told". The BFF's schema makes the same distinction.
  closed_at: timestampSchema.nullable(),
});
export type SessionContextTransport = z.infer<typeof sessionContextSchema>;

// .strict() rejects unknown fields instead of silently dropping them.
// For request bodies that is the safer default: a caller who sends
// { "learner_id": ..., "status": "closed" } learns straight away that
// `status` is not something they are allowed to set.
export const openSessionBodySchema = z
  .object({
    adviser_id: adviserIdSchema,
    learner_id: learnerIdSchema,
  })
  .strict();
export type OpenSessionBody = z.infer<typeof openSessionBodySchema>;

// ---------------------------------------------------------------------------
// Module Catalogue API
// ---------------------------------------------------------------------------

export const studyModuleSchema = z.object({
  module_id: moduleIdSchema,
  title: z.string().min(1),
  level: z.number().int().min(4).max(7),
  credit_value: z.number().int().positive(),
  delivery: z.enum(['online', 'blended', 'campus']),
  enrolment_status: z.enum(['enrolled', 'completed', 'withdrawn']),
});
export type StudyModuleTransport = z.infer<typeof studyModuleSchema>;

export const moduleListSchema = z.object({
  learner_id: learnerIdSchema,
  items: z.array(studyModuleSchema),
});
export type ModuleListTransport = z.infer<typeof moduleListSchema>;

// ---------------------------------------------------------------------------
// Study Progress API
// ---------------------------------------------------------------------------
// This API runs from day one, but the BFF does not call it yet.
// Integrating it is the Phase 17 exercise.

export const studyProgressItemSchema = z
  .object({
    module_id: moduleIdSchema,
    percent_complete: z.number().int().min(0).max(100),
    assessments_submitted: z.number().int().min(0),
    assessments_total: z.number().int().min(0),
    last_activity_at: timestampSchema.nullable(),
  })
  // A rule that spans two fields. A plain TypeScript type cannot express it.
  .refine((item) => item.assessments_submitted <= item.assessments_total, {
    message: 'assessments_submitted cannot exceed assessments_total',
    path: ['assessments_submitted'],
  });
export type StudyProgressItemTransport = z.infer<typeof studyProgressItemSchema>;

export const studyProgressSchema = z.object({
  learner_id: learnerIdSchema,
  items: z.array(studyProgressItemSchema),
});
export type StudyProgressTransport = z.infer<typeof studyProgressSchema>;

// ---------------------------------------------------------------------------
// Support Request API
// ---------------------------------------------------------------------------

export const supportRequestCategorySchema = z.enum([
  'timetable',
  'assessment',
  'technical',
  'wellbeing-referral',
  'other',
]);

export const supportRequestSchema = z.object({
  request_id: supportRequestIdSchema,
  learner_id: learnerIdSchema,
  opened_by: adviserIdSchema,
  category: supportRequestCategorySchema,
  summary: z.string().min(1).max(120),
  details: z.string().max(2000),
  status: z.enum(['open', 'escalated', 'closed']),
  priority: z.enum(['normal', 'high']),
  created_at: timestampSchema,
  updated_at: timestampSchema,
  closed_at: timestampSchema.nullable(),
  resolution: z.string().max(500).nullable(),
});
export type SupportRequestTransport = z.infer<typeof supportRequestSchema>;

export const supportRequestListSchema = z.object({
  learner_id: learnerIdSchema,
  items: z.array(supportRequestSchema),
});
export type SupportRequestListTransport = z.infer<typeof supportRequestListSchema>;

// The caller chooses very little when creating a request. The identifier,
// status, priority and timestamps are all decided by the API.
export const createSupportRequestBodySchema = z
  .object({
    learner_id: learnerIdSchema,
    opened_by: adviserIdSchema,
    category: supportRequestCategorySchema,
    summary: z.string().trim().min(1).max(120),
    details: z.string().trim().max(2000),
  })
  .strict();
export type CreateSupportRequestBody = z.infer<typeof createSupportRequestBodySchema>;

export const updateSupportRequestBodySchema = z
  .object({
    summary: z.string().trim().min(1).max(120).optional(),
    details: z.string().trim().max(2000).optional(),
  })
  .strict()
  .refine((body) => body.summary !== undefined || body.details !== undefined, {
    message: 'Provide summary, details or both',
  });
export type UpdateSupportRequestBody = z.infer<typeof updateSupportRequestBodySchema>;

export const escalateSupportRequestBodySchema = z
  .object({ reason: z.string().trim().min(1).max(500) })
  .strict();
export type EscalateSupportRequestBody = z.infer<typeof escalateSupportRequestBodySchema>;

export const closeSupportRequestBodySchema = z
  .object({ resolution: z.string().trim().min(1).max(500) })
  .strict();
export type CloseSupportRequestBody = z.infer<typeof closeSupportRequestBodySchema>;

// ---------------------------------------------------------------------------
// Notification routes (hosted alongside the Support Request API)
// ---------------------------------------------------------------------------

export const notificationSchema = z.object({
  notification_id: notificationIdSchema,
  request_id: supportRequestIdSchema,
  kind: z.enum(['escalation', 'closure']),
  created_at: timestampSchema,
});
export type NotificationTransport = z.infer<typeof notificationSchema>;

export const notificationListSchema = z.object({
  request_id: supportRequestIdSchema,
  items: z.array(notificationSchema),
});
export type NotificationListTransport = z.infer<typeof notificationListSchema>;
