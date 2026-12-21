import { learnerIdSchema, createSupportRequestBodySchema } from '@lab/validation';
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
  type SupportRequest {
    requestId: ID!
    learnerId: ID!
    openedBy: ID!
    summary: String!
    details: String!
    category: String!
    status: String!
    priority: String!
    createdAt: String!
  }
  type Query {
    learnerProfile(learnerId: ID!): LearnerProfile
    studyModules(learnerId: ID!): [StudyModule!]
    supportRequests(learnerId: ID!): [SupportRequest!]
  }
  input NewSupportRequest {
    learnerId: ID!
    summary: String!
    details: String!
    category: String!
  }
  type Mutation {
    createSupportRequest(input: NewSupportRequest!, idempotencyKey: String!): SupportRequest
  }
`;

export function createContext(deps: Dependencies, caller: Caller) {
  return { caller, services: createServices(deps, caller) };
}
export type Context = ReturnType<typeof createContext>;

function authorise(caller: Caller, scope: string) {
  if (!caller.scopes.includes(scope)) throw new LabError('FORBIDDEN');
}

function read(operation: 'profile' | 'modules' | 'support') {
  return (_root: unknown, args: { learnerId: string }, ctx: Context) => {
    authorise(ctx.caller, 'portal.read');
    const id = learnerIdSchema.safeParse(args.learnerId);
    if (!id.success) throw new LabError('BAD_USER_INPUT');
    return ctx.services[operation](id.data);
  };
}

interface CreateArgs {
  input: { learnerId: string; category: string; summary: string; details: string };
  idempotencyKey: string;
}
export const resolvers = {
  Query: {
    learnerProfile: read('profile'),
    studyModules: read('modules'),
    supportRequests: read('support'),
  },
  Mutation: {
    createSupportRequest(_root: unknown, { input, idempotencyKey }: CreateArgs, ctx: Context) {
      authorise(ctx.caller, 'portal.write');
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
      return ctx.services.create(body.data, idempotencyKey);
    },
  },
};
