// In-memory data store shared by the fictional APIs.
//
// A real system would give each API its own database. Here one object holds
// everything, and each API only ever touches its own part of it. The store
// starts from the synthetic fixtures and is lost when the process stops,
// which is exactly what a learning environment wants: restart to reset.

import { fixtures, type LabSeed } from '@lab/fixtures';
import type {
  AdviserTransport,
  LearnerProfileTransport,
  NotificationTransport,
  SessionContextTransport,
  StudyModuleTransport,
  StudyProgressItemTransport,
  SupportRequestTransport,
} from '@lab/validation';
import type { LabResponse } from './http';

export interface IdempotencyRecord {
  /** A stable text form of the request body that first used the key. */
  fingerprint: string;
  /** The response that was returned the first time. */
  response: LabResponse;
}

export interface LabStore {
  advisers: Map<string, AdviserTransport>;
  learners: Map<string, LearnerProfileTransport>;
  sessions: Map<string, SessionContextTransport>;
  modulesByLearner: Map<string, StudyModuleTransport[]>;
  progressByLearner: Map<string, StudyProgressItemTransport[]>;
  supportRequests: Map<string, SupportRequestTransport>;
  notifications: NotificationTransport[];
  idempotency: Map<string, IdempotencyRecord>;
  /** Hands out the next identifier of a kind, for example request-demo-004. */
  nextId(kind: 'session' | 'request' | 'notification'): string;
}

function highestNumber(ids: Iterable<string>): number {
  let highest = 0;
  for (const id of ids) {
    const match = /(\d+)$/.exec(id);
    if (match?.[1]) {
      highest = Math.max(highest, Number(match[1]));
    }
  }
  return highest;
}

/**
 * Creates an independent store.
 *
 * The seed is deep-copied first. Without the copy, two stores (for example
 * two tests) would share the same underlying objects, and a change made
 * through one would silently appear in the other.
 */
export function createLabStore(seed: LabSeed = fixtures): LabStore {
  const data = JSON.parse(JSON.stringify(seed)) as LabSeed;

  const sessions = new Map(data.sessions.map((session) => [session.session_id, session]));
  const supportRequests = new Map(
    data.supportRequests.map((request) => [request.request_id, request]),
  );

  const counters = {
    session: highestNumber(sessions.keys()),
    request: highestNumber(supportRequests.keys()),
    notification: 0,
  };

  return {
    advisers: new Map(data.advisers.map((adviser) => [adviser.adviser_id, adviser])),
    learners: new Map(data.learners.map((learner) => [learner.learner_id, learner])),
    sessions,
    modulesByLearner: new Map(Object.entries(data.modulesByLearner)),
    progressByLearner: new Map(Object.entries(data.progressByLearner)),
    supportRequests,
    notifications: [],
    idempotency: new Map(),
    nextId(kind) {
      counters[kind] += 1;
      const number = String(counters[kind]).padStart(3, '0');
      // The prefixes match the identifier formats in @lab/validation.
      const prefix = kind === 'session' ? 'session-demo' : `${kind}-demo`;
      return `${prefix}-${number}`;
    },
  };
}
