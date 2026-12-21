// Synthetic data for the whole lab. One source, used by the fictional APIs,
// the tests, the GitHub Pages demo and the Bruno examples.
//
// Everything here is invented. Names are deliberately generic, email
// addresses use the reserved `.example` domain (which can never be a real
// address), and identifiers follow obviously fake patterns.
//
// The data is stored in transport shape (snake_case), because it stands in
// for the rows a real API would read from its own database.

import type {
  AdviserTransport,
  LearnerProfileTransport,
  SessionContextTransport,
  StudyModuleTransport,
  StudyProgressItemTransport,
  SupportRequestTransport,
} from '@lab/validation';

export interface LabSeed {
  advisers: AdviserTransport[];
  learners: LearnerProfileTransport[];
  sessions: SessionContextTransport[];
  modulesByLearner: Record<string, StudyModuleTransport[]>;
  progressByLearner: Record<string, StudyProgressItemTransport[]>;
  supportRequests: SupportRequestTransport[];
}

export const fixtures: LabSeed = {
  advisers: [
    { adviser_id: 'adviser-example', display_name: 'Example Adviser' },
    { adviser_id: 'adviser-second', display_name: 'Second Example Adviser' },
  ],

  learners: [
    {
      learner_id: 'learner-001',
      display_name: 'Example Learner One',
      email: 'learner-001@learning.example',
      programme: { code: 'BSC-SE', title: 'BSc Software Engineering' },
      year_of_study: 1,
      enrolled_on: '2025-09-22',
      status: 'active',
    },
    {
      learner_id: 'learner-002',
      display_name: 'Example Learner Two',
      email: 'learner-002@learning.example',
      programme: { code: 'BSC-CS', title: 'BSc Computing Systems' },
      year_of_study: 2,
      enrolled_on: '2024-09-23',
      status: 'active',
    },
    {
      // A learner with no modules, no progress and no support requests.
      // Exists so the empty states in the interface can be exercised.
      learner_id: 'learner-003',
      display_name: 'Example Learner Three',
      email: 'learner-003@learning.example',
      programme: { code: 'BSC-SE', title: 'BSc Software Engineering' },
      year_of_study: 1,
      enrolled_on: '2025-09-22',
      status: 'paused',
    },
  ],

  sessions: [
    {
      session_id: 'session-demo-001',
      adviser_id: 'adviser-example',
      learner_id: 'learner-001',
      status: 'open',
      opened_at: '2026-01-15T09:30:00.000Z',
      closed_at: null,
    },
  ],

  modulesByLearner: {
    'learner-001': [
      {
        module_id: 'module-ts-101',
        title: 'TypeScript Fundamentals',
        level: 4,
        credit_value: 20,
        delivery: 'blended',
        enrolment_status: 'enrolled',
      },
      {
        module_id: 'module-api-102',
        title: 'Designing HTTP APIs',
        level: 4,
        credit_value: 20,
        delivery: 'online',
        enrolment_status: 'enrolled',
      },
      {
        module_id: 'module-web-100',
        title: 'Web Foundations',
        level: 4,
        credit_value: 10,
        delivery: 'campus',
        enrolment_status: 'completed',
      },
    ],
    'learner-002': [
      {
        module_id: 'module-gql-201',
        title: 'GraphQL in Practice',
        level: 5,
        credit_value: 20,
        delivery: 'online',
        enrolment_status: 'enrolled',
      },
      {
        module_id: 'module-sec-202',
        title: 'Application Security',
        level: 5,
        credit_value: 20,
        delivery: 'blended',
        enrolment_status: 'withdrawn',
      },
    ],
    'learner-003': [],
  },

  progressByLearner: {
    'learner-001': [
      {
        module_id: 'module-ts-101',
        percent_complete: 65,
        assessments_submitted: 2,
        assessments_total: 3,
        last_activity_at: '2026-01-14T16:05:00.000Z',
      },
      {
        module_id: 'module-api-102',
        percent_complete: 20,
        assessments_submitted: 0,
        assessments_total: 2,
        last_activity_at: '2026-01-10T11:42:00.000Z',
      },
      {
        module_id: 'module-web-100',
        percent_complete: 100,
        assessments_submitted: 1,
        assessments_total: 1,
        last_activity_at: '2025-12-12T14:00:00.000Z',
      },
    ],
    'learner-002': [
      {
        module_id: 'module-gql-201',
        percent_complete: 40,
        assessments_submitted: 1,
        assessments_total: 3,
        last_activity_at: '2026-01-13T10:15:00.000Z',
      },
      {
        // Withdrawn before starting: no activity has ever been recorded.
        module_id: 'module-sec-202',
        percent_complete: 0,
        assessments_submitted: 0,
        assessments_total: 2,
        last_activity_at: null,
      },
    ],
    'learner-003': [],
  },

  supportRequests: [
    {
      request_id: 'request-demo-001',
      learner_id: 'learner-001',
      opened_by: 'adviser-example',
      category: 'timetable',
      summary: 'Tutorial clashes with a lab session',
      details: 'The Tuesday tutorial overlaps the second half of the lab.',
      status: 'open',
      priority: 'normal',
      created_at: '2026-01-12T10:00:00.000Z',
      updated_at: '2026-01-12T10:00:00.000Z',
      closed_at: null,
      resolution: null,
    },
    {
      request_id: 'request-demo-002',
      learner_id: 'learner-001',
      opened_by: 'adviser-second',
      category: 'technical',
      summary: 'Cannot open the assessment portal',
      details: 'The portal shows a blank page after sign-in.',
      status: 'closed',
      priority: 'normal',
      created_at: '2025-11-03T13:20:00.000Z',
      updated_at: '2025-11-04T09:05:00.000Z',
      closed_at: '2025-11-04T09:05:00.000Z',
      resolution: 'Browser cache cleared; portal now loads.',
    },
    {
      request_id: 'request-demo-003',
      learner_id: 'learner-002',
      opened_by: 'adviser-example',
      category: 'assessment',
      summary: 'Extension request for coursework two',
      details: 'Asked how to apply for an extension.',
      status: 'escalated',
      priority: 'high',
      created_at: '2026-01-08T15:45:00.000Z',
      updated_at: '2026-01-09T08:30:00.000Z',
      closed_at: null,
      resolution: null,
    },
  ],
};
