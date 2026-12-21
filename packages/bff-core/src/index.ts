import {
  sessionIdSchema,
  supportRequestIdSchema,
  updateSupportRequestBodySchema,
  escalateSupportRequestBodySchema,
  closeSupportRequestBodySchema,
  learnerIdSchema,
  createSupportRequestBodySchema,
} from '@lab/validation';
import { LabError, type Caller, type Dependencies } from './client';
import { createServices } from './services';

export { LabError };
export type { Audience, Caller, Dependencies, Transport } from './client';
export { createTokenService, type IssueToken } from './tokens';

export const typeDefs = `
  type LearnerProfile {
    learnerId: ID!
    displayName: String!
    email: String!
    programme: String!
    yearOfStudy: Int!
    status: String!
  }
  type StudyModule {
    moduleId: ID!
    title: String!
    level: Int!
    credits: Int!
    delivery: String!
    enrolmentStatus: String!
  }
  type StudyProgress {
    moduleId: ID!
    percentComplete: Int!
    assessmentsSubmitted: Int!
    assessmentsTotal: Int!
    lastActivityAt: String
  }
  type Session {
    sessionId: ID!
    learnerId: ID!
    adviserId: ID!
    status: String!
    openedAt: String!
    closedAt: String
  }
  type Notification {
    notificationId: ID!
    requestId: ID!
    kind: String!
    createdAt: String!
  }
  type SupportRequest {
    requestId: ID!
    learnerId: ID!
    openedBy: ID!
    summary: String!
    details: String!
    category: String!
    status: String!
    priority: String!
    updatedAt: String!
    closedAt: String
    resolution: String
    createdAt: String!
  }
  type Query {
    session(sessionId:ID!): Session
    notifications(learnerId:ID!,requestId:ID!): [Notification!]
    learnerProfile(learnerId: ID!): LearnerProfile
    studyModules(learnerId: ID!): [StudyModule!]
    studyProgress(learnerId: ID!): [StudyProgress!]
    supportRequests(learnerId: ID!): [SupportRequest!]
  }
  input NewSupportRequest {
    learnerId: ID!
    summary: String!
    details: String!
    category: String!
  }
  input SupportUpdate { summary: String, details: String }
  type Mutation {
    openSession(learnerId:ID!): Session
    closeSession(sessionId:ID!): Session
    updateSupportRequest(learnerId:ID!,requestId:ID!,input:SupportUpdate!): SupportRequest
    escalateSupportRequest(learnerId:ID!,requestId:ID!,reason:String!): SupportRequest
    closeSupportRequest(learnerId:ID!,requestId:ID!,resolution:String!): SupportRequest
    createSupportRequest(input: NewSupportRequest!, idempotencyKey: String!): SupportRequest
  }
`;

export function createContext(deps: Dependencies, caller: Caller) {
  caller.trace?.(6);
  return { caller, deps };
}
export type Context = ReturnType<typeof createContext>;

function authorise({ caller, deps }: Context, scope: string, operation: string) {
  const allowed = caller.scopes.includes(scope);
  caller.trace?.(9, {
    operation,
    scope,
    check: 'scope',
    decision: allowed ? 'allowed' : 'denied',
    errorCode: allowed ? undefined : 'FORBIDDEN',
  });
  if (!allowed) throw new LabError('FORBIDDEN');
  // Bind the field per resolver. Sibling promises can run concurrently.
  return createServices(deps, {
    ...caller,
    trace: (stage, details) => caller.trace?.(stage, { ...details, operation }),
  });
}

function read(operation: 'profile' | 'modules' | 'progress' | 'support') {
  return (_root: unknown, args: { learnerId: string }, ctx: Context) => {
    const services = authorise(
      ctx,
      'portal.read',
      {
        profile: 'learnerProfile',
        modules: 'studyModules',
        progress: 'studyProgress',
        support: 'supportRequests',
      }[operation],
    );
    const id = learnerIdSchema.safeParse(args.learnerId);
    if (!id.success) throw new LabError('BAD_USER_INPUT');
    return services[operation](id.data);
  };
}

interface CreateArgs {
  input: { learnerId: string; category: string; summary: string; details: string };
  idempotencyKey: string;
}
function validated<T>(
  schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false } },
  value: unknown,
): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new LabError('BAD_USER_INPUT');
  return parsed.data;
}
type TicketArgs = { learnerId: string; requestId: string };
function ticketIds(args: TicketArgs) {
  return [
    validated(learnerIdSchema, args.learnerId),
    validated(supportRequestIdSchema, args.requestId),
  ] as const;
}
export const resolvers = {
  Query: {
    session(_root: unknown, args: { sessionId: string }, ctx: Context) {
      const services = authorise(ctx, 'portal.read', 'session');
      return services.session(validated(sessionIdSchema, args.sessionId));
    },
    notifications(_root: unknown, args: TicketArgs, ctx: Context) {
      const services = authorise(ctx, 'portal.read', 'notifications');
      return services.notifications(...ticketIds(args));
    },
    learnerProfile: read('profile'),
    studyModules: read('modules'),
    studyProgress: read('progress'),
    supportRequests: read('support'),
  },
  Mutation: {
    openSession(_root: unknown, args: { learnerId: string }, ctx: Context) {
      const services = authorise(ctx, 'portal.write', 'openSession');
      return services.openSession(validated(learnerIdSchema, args.learnerId));
    },
    closeSession(_root: unknown, args: { sessionId: string }, ctx: Context) {
      const services = authorise(ctx, 'portal.write', 'closeSession');
      return services.closeSession(validated(sessionIdSchema, args.sessionId));
    },
    updateSupportRequest(_root: unknown, args: TicketArgs & { input: unknown }, ctx: Context) {
      const services = authorise(ctx, 'portal.write', 'updateSupportRequest');
      return services.change(
        ...ticketIds(args),
        'update',
        validated(updateSupportRequestBodySchema, args.input),
      );
    },
    escalateSupportRequest(_root: unknown, args: TicketArgs & { reason: string }, ctx: Context) {
      const services = authorise(ctx, 'portal.write', 'escalateSupportRequest');
      return services.change(
        ...ticketIds(args),
        'escalate',
        validated(escalateSupportRequestBodySchema, { reason: args.reason }),
      );
    },
    closeSupportRequest(_root: unknown, args: TicketArgs & { resolution: string }, ctx: Context) {
      const services = authorise(ctx, 'portal.write', 'closeSupportRequest');
      return services.change(
        ...ticketIds(args),
        'close',
        validated(closeSupportRequestBodySchema, { resolution: args.resolution }),
      );
    },
    createSupportRequest(_root: unknown, { input, idempotencyKey }: CreateArgs, ctx: Context) {
      const services = authorise(ctx, 'portal.write', 'createSupportRequest');
      // The adviser comes from the verified caller, never the mutation input.
      const body = createSupportRequestBodySchema.safeParse({
        learner_id: input.learnerId,
        opened_by: ctx.caller.adviserId,
        category: input.category,
        summary: input.summary,
        details: input.details,
      });
      if (!body.success || !/^[A-Za-z0-9-]{8,64}$/.test(idempotencyKey))
        throw new LabError('BAD_USER_INPUT');
      return services.create(body.data, idempotencyKey);
    },
  },
};
