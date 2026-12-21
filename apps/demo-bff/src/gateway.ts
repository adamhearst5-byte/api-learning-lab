import type { TraceCollector } from '@lab/request-tracing';
import { randomUUID } from 'node:crypto';
import express, { type ErrorRequestHandler } from 'express';
import { verifyLocalLabel } from '@lab/local-apis';
import { LabError, type Audience, type Transport } from '@lab/bff-core';

const routes: Audience[] = [
  'learner-context-api',
  'module-catalogue-api',
  'study-progress-api',
  'support-request-api',
];

// Loopback teaching proxy. The BFF controls destinations. The REST handler
// still enforces route-specific scopes, channel rules and state transitions.
export function createGateway(forward: Transport, limit = 240, traces?: TraceCollector) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb', inflate: false }));
  for (const audience of routes) {
    let count = 0,
      reset = Date.now() + 60000;
    app.use('/' + audience, async (req, res) => {
      const value = req.get('x-correlation-id');
      const correlation = value && /^[A-Za-z0-9_-]{1,80}$/.test(value) ? value : randomUUID();
      res.set('x-correlation-id', correlation);
      const start = Date.now();
      const requestId = req.get('x-request-id') ?? randomUUID();
      const trace = traces?.join(correlation, requestId);
      if (trace) {
        res.set('x-request-id', requestId);
        res.once('finish', () =>
          trace(16, { statusCode: res.statusCode, durationMs: Date.now() - start }),
        );
      }
      const authorization = req.get('authorization');
      const token = authorization?.match(/^Bearer (\S+)$/i)?.[1];
      const grant = token && (await verifyLocalLabel(token));
      if (!grant || grant.audience !== audience || grant.subject !== 'learning-bff') {
        trace?.(14, { statusCode: 401, errorCode: 'UNAUTHENTICATED' });
        res.status(401).end();
        return;
      }
      const now = Date.now();
      if (now >= reset) {
        count = 0;
        reset = now + 60000;
      }
      if (++count > limit) {
        trace?.(14, { statusCode: 429, errorCode: 'RATE_LIMITED' });
        res
          .set('retry-after', String(Math.ceil((reset - now) / 1000)))
          .status(429)
          .end();
        return;
      }
      const nextRequestId = randomUUID();
      trace?.(14, {
        nextRequestId,
        decision: 'allowed',
        method: req.method,
        path: req.path,
        headers: { authorization, 'x-channel': req.get('x-channel') },
      });
      const result = await forward(audience, {
        path: req.path,
        method: req.method,
        headers: {
          authorization,
          'x-channel': req.get('x-channel'),
          'x-request-id': nextRequestId,
          'x-correlation-id': correlation,
          'idempotency-key': req.get('idempotency-key'),
          ...(req.body !== undefined && { 'content-type': 'application/json' }),
        },
        body: req.body,
      });
      if (result.retryAfter) res.set('retry-after', result.retryAfter);
      res.status(result.status).json(result.body);
    });
  }
  app.use((_req, res) => {
    res.status(404).end();
  });
  const failure: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) return next(error);
    res
      .status(
        error instanceof LabError && error.code === 'TIMEOUT'
          ? 504
          : error.type === 'entity.parse.failed'
            ? 400
            : 502,
      )
      .end();
  };
  app.use(failure);
  return app;
}
