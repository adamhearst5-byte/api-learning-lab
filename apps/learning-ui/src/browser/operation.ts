import {
  buildSchema,
  execute,
  getOperationAST,
  parse,
  validate,
  type GraphQLFieldResolver,
  type GraphQLFormattedError,
} from 'graphql';
import { LabError, resolvers, typeDefs, type Context } from '@lab/bff-core';

const schema = buildSchema(typeDefs);
type Resolver = GraphQLFieldResolver<unknown, Context>;

// GraphQL.js handles aliases, variables, field selection, sibling queries
// and serial mutations. Only the top-level fields need our resolver hooks.
function instrument(resolve: Resolver): Resolver {
  return async (root, args, context, info) => {
    const operation = info.fieldName;
    const trace = context.caller.trace;
    const start = Date.now();
    trace?.(8, { operation, inputCount: Object.keys(args).length });
    try {
      const result = await resolve(root, args, context, info);
      trace?.(18, {
        operation,
        durationMs: Date.now() - start,
        outputCount: Array.isArray(result) ? result.length : result == null ? 0 : 1,
      });
      return result;
    } catch (error) {
      trace?.(18, {
        operation,
        durationMs: Date.now() - start,
        outputCount: 0,
        errorCode: error instanceof LabError ? error.code : 'INTERNAL_SERVER_ERROR',
      });
      throw error;
    }
  };
}

for (const [type, fields] of [
  [schema.getQueryType(), resolvers.Query],
  [schema.getMutationType(), resolvers.Mutation],
] as const) {
  for (const [name, resolve] of Object.entries(fields)) {
    type!.getFields()[name]!.resolve = instrument(resolve as Resolver);
  }
}

type References = { requestId: string; correlationId: string };
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export async function runOperation(body: unknown, context: Context, refs: References) {
  const trace = context.caller.trace;
  function reject(code: string) {
    trace?.(7, { errorCode: code });
    trace?.(19, { errors: 1, errorCode: code, outputCount: 0 });
    return {
      status: 400,
      body: {
        errors: [{ message: 'Check the operation and variables.', extensions: { ...refs, code } }],
      },
    };
  }
  if (!record(body) || typeof body.query !== 'string') return reject('BAD_REQUEST');
  const { variables, operationName } = body;
  if (
    (variables != null && !record(variables)) ||
    (operationName != null && typeof operationName !== 'string')
  )
    return reject('BAD_REQUEST');
  let document;
  try {
    document = parse(body.query, { maxTokens: 2000 });
  } catch {
    return reject('GRAPHQL_PARSE_FAILED');
  }
  if (validate(schema, document).length) return reject('GRAPHQL_VALIDATION_FAILED');
  const operation = getOperationAST(document, operationName);
  if (!operation) return reject('BAD_REQUEST');
  trace?.(7, { operation: operation.operation, decision: 'valid' });
  const result = await execute({
    schema,
    document,
    variableValues: variables,
    operationName,
    contextValue: context,
  });
  // GraphQL validation and coercion errors can include arbitrary inputs.
  // Only a LabError has a message designed for the learner.
  const errors = result.errors?.map((error): GraphQLFormattedError => {
    const cause = error.originalError;
    if (cause instanceof LabError)
      return {
        message: cause.message,
        path: error.path,
        extensions: { ...refs, code: cause.code, retryAfterSeconds: cause.retryAfterSeconds },
      };
    if (!error.path)
      return {
        message: 'Check the operation and variables.',
        extensions: { ...refs, code: 'BAD_USER_INPUT' },
      };
    return {
      message: 'An unexpected error occurred.',
      extensions: { ...refs, code: 'INTERNAL_SERVER_ERROR' },
    };
  });
  trace?.(19, {
    errors: errors?.length ?? 0,
    errorCode: errors?.[0]?.extensions?.code,
    outputCount: Object.keys(result.data ?? {}).length,
  });
  return {
    status: errors && result.data === undefined ? 400 : 200,
    body: { data: result.data, errors },
  };
}
