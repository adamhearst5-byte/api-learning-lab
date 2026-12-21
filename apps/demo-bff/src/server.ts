import { TraceCollector, isId } from '@lab/request-tracing';
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import express, { type ErrorRequestHandler } from 'express';
import { ApolloServer } from '@apollo/server';
import { unwrapResolverError } from '@apollo/server/errors';
import { ApolloServerPluginLandingPageDisabled } from '@apollo/server/plugin/disabled';
import { expressMiddleware } from '@as-integrations/express5';
import {
  createContext,
  LabError,
  resolvers,
  typeDefs,
  type Context,
  type Dependencies,
} from '@lab/bff-core';

// Synthetic assignments belong to the local host. The missing-record lesson
// keeps an explicitly assigned but absent learner-999 on both caseloads.
const advisers = new Map([
  [
    'Bearer demo-adviser',
    {
      adviserId: 'adviser-example',
      scopes: ['portal.read', 'portal.write'],
      assignedLearners: ['learner-001', 'learner-002', 'learner-003', 'learner-999'],
    },
  ],
  [
    'Bearer demo-reader',
    {
      adviserId: 'adviser-second',
      scopes: ['portal.read'],
      assignedLearners: ['learner-001', 'learner-003', 'learner-999'],
    },
  ],
]);

function owner(session: string | undefined, adviserId: string) {
  if (isId(session)) return adviserId + ':' + session;
}
export async function createLocalBff(deps: Dependencies, traces = new TraceCollector()) {
  // Apollo's formatError runs for validation errors as well as resolver errors.
  const metadata = new AsyncLocalStorage<{ requestId: string; correlationId: string }>();
  const server = new ApolloServer<Context>({
    typeDefs,
    resolvers,
    includeStacktraceInErrorResponses: false,
    plugins: [
      ApolloServerPluginLandingPageDisabled(),
      {
        async requestDidStart({ contextValue }) {
          const trace = contextValue.caller.trace;
          if (!trace) return;
          let resolved = false;
          return {
            async didResolveOperation({ operation }) {
              resolved = true;
              trace(7, { operation: operation?.operation, decision: 'valid' });
            },
            async executionDidStart() {
              return {
                willResolveField({ info, args }) {
                  if (info.path.prev) return;
                  const operation = info.fieldName;
                  const start = Date.now();
                  trace(8, { operation, inputCount: Object.keys(args).length });
                  return (error, result) => {
                    const cause = error && unwrapResolverError(error);
                    trace(18, {
                      operation,
                      durationMs: Date.now() - start,
                      outputCount: Array.isArray(result) ? result.length : result == null ? 0 : 1,
                      errorCode:
                        cause instanceof LabError
                          ? cause.code
                          : cause
                            ? 'INTERNAL_SERVER_ERROR'
                            : undefined,
                    });
                  };
                },
              };
            },
            async willSendResponse({ response }) {
              if (response.body.kind !== 'single') return;
              const { errors, data } = response.body.singleResult;
              const errorCode = errors?.[0]?.extensions?.code;
              if (!resolved) trace(7, { errorCode: errorCode ?? 'BAD_REQUEST' });
              trace(19, {
                errors: errors?.length ?? 0,
                errorCode,
                outputCount: Object.keys(data ?? {}).length,
              });
            },
          };
        },
      },
    ],
    formatError(formatted, error) {
      const cause = unwrapResolverError(error);
      if (cause instanceof LabError)
        return {
          message: cause.message,
          path: formatted.path,
          extensions: {
            ...metadata.getStore(),
            code: cause.code,
            retryAfterSeconds: cause.retryAfterSeconds,
          },
        };
      const code = formatted.extensions?.code;
      if (
        code === 'GRAPHQL_PARSE_FAILED' ||
        code === 'GRAPHQL_VALIDATION_FAILED' ||
        code === 'BAD_USER_INPUT' ||
        code === 'BAD_REQUEST'
      ) {
        return {
          message: 'Check the operation and variables.',
          extensions: { ...metadata.getStore(), code },
        };
      }
      return {
        message: 'An unexpected error occurred.',
        extensions: { ...metadata.getStore(), code: 'INTERNAL_SERVER_ERROR' },
      };
    },
  });
  await server.start();
  const app = express();
  app.disable('x-powered-by');
  app.get('/learning/traces/:id', (req, res) => {
    res.set('cache-control', 'no-store');
    const adviser = advisers.get(req.get('authorization') ?? '');
    if (!adviser) {
      res.status(401).end();
      return;
    }
    const key = owner(req.get('x-lab-session'), adviser.adviserId);
    const trace = key && isId(req.params.id) && traces.read(key, req.params.id);
    if (!trace) {
      res.status(404).end();
      return;
    }
    res.json(trace);
  });
  app.post(
    '/graphql',
    (req, res, next) => {
      const id = req.get('x-correlation-id');
      const correlationId = id && /^[A-Za-z0-9_-]{1,80}$/.test(id) ? id : randomUUID();
      const requestId = randomUUID();
      res.set('x-request-id', requestId);
      res.set('x-correlation-id', correlationId);
      metadata.run({ correlationId, requestId }, next);
    },
    (req, res, next) => {
      const adviser = advisers.get(req.get('authorization') ?? '');
      res.set('cache-control', 'no-store');

      if (!adviser) {
        res
          .set('www-authenticate', 'Bearer')
          .status(401)
          .json({
            errors: [
              {
                message: 'Choose a local adviser.',
                extensions: { ...metadata.getStore(), code: 'UNAUTHENTICATED' },
              },
            ],
          });
        return;
      }
      const key = owner(req.get('x-lab-session'), adviser.adviserId);
      const ids = metadata.getStore()!;
      const trace = key ? traces.start(key, ids.correlationId, ids.requestId) : undefined;
      if (trace) {
        const start = Date.now();
        trace(4, {
          method: req.method,
          path: req.path,
          headers: { authorization: req.get('authorization'), 'x-channel': req.get('x-channel') },
        });
        trace(5, { decision: adviser.scopes.includes('portal.write') ? 'adviser' : 'reader' });
        res.once('finish', () =>
          trace(20, { statusCode: res.statusCode, durationMs: Date.now() - start }),
        );
      }
      res.locals.caller = {
        trace,
        ...adviser,
        correlationId: metadata.getStore()?.correlationId,
        channel: req.get('x-channel'),
      };
      next();
    },
    express.json({ limit: '32kb', inflate: false }),
    expressMiddleware(server, {
      context: async ({ res }) => createContext(deps, res.locals.caller),
    }),
  );
  const fail: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) return next(error);
    res.status(error.type === 'entity.too.large' ? 413 : 400).json({
      errors: [
        {
          message: 'Check the JSON request.',
          extensions: { ...metadata.getStore(), code: 'BAD_REQUEST' },
        },
      ],
    });
  };
  app.use(fail);
  return { app, stop: () => server.stop() };
}
