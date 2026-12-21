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
  const server = new ApolloServer<Context>({
    typeDefs,
    resolvers,
    includeStacktraceInErrorResponses: false,
    plugins: [ApolloServerPluginLandingPageDisabled()],
    formatError(formatted, error) {
      const cause = unwrapResolverError(error);
      if (cause instanceof LabError)
        return { message: cause.message, path: formatted.path, extensions: { code: cause.code } };
      const code = formatted.extensions?.code;
      if (
        code === 'GRAPHQL_PARSE_FAILED' ||
        code === 'GRAPHQL_VALIDATION_FAILED' ||
        code === 'BAD_USER_INPUT' ||
        code === 'BAD_REQUEST'
      ) {
        return { message: 'Check the operation and variables.', extensions: { code } };
      }
      return {
        message: 'An unexpected error occurred.',
        extensions: { code: 'INTERNAL_SERVER_ERROR' },
      };
    },
  });
  await server.start();
  const app = express();
  app.disable('x-powered-by');
  app.post(
    '/graphql',
    (req, res, next) => {
      const scopes = advisers.get(req.get('authorization') ?? '');
      res.set('cache-control', 'no-store');
      res.set('x-request-id', randomUUID());
      if (!scopes) {
        res
          .set('www-authenticate', 'Bearer')
          .status(401)
          .json({
            errors: [
              { message: 'Choose a local adviser.', extensions: { code: 'UNAUTHENTICATED' } },
            ],
          });
        return;
      }
      const id = req.get('x-correlation-id');
      const correlationId = id && /^[A-Za-z0-9_-]{1,80}$/.test(id) ? id : randomUUID();
      res.set('x-correlation-id', correlationId);
      res.locals.caller = {
        adviserId: 'adviser-example',
        scopes,
        correlationId,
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
      errors: [{ message: 'Check the JSON request.', extensions: { code: 'BAD_REQUEST' } }],
    });
  };
  app.use(fail);
  return { app, stop: () => server.stop() };
}
