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

const advisers = new Map([
  ['Bearer demo-adviser', ['portal.read', 'portal.write']],
  ['Bearer demo-reader', ['portal.read']],
]);

export async function createLocalBff(deps: Dependencies) {
  // Apollo's formatError runs for validation errors as well as resolver errors.
  const metadata = new AsyncLocalStorage<{ requestId: string; correlationId: string }>();
  const server = new ApolloServer<Context>({
    typeDefs,
    resolvers,
    includeStacktraceInErrorResponses: false,
    plugins: [ApolloServerPluginLandingPageDisabled()],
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
      const scopes = advisers.get(req.get('authorization') ?? '');
      res.set('cache-control', 'no-store');

      if (!scopes) {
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
      res.locals.caller = {
        adviserId: scopes.includes('portal.write') ? 'adviser-example' : 'adviser-second',
        scopes,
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
