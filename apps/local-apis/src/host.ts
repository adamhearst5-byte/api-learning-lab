import type { TraceCollector } from '@lab/request-tracing';
import { randomUUID } from 'node:crypto';
import express, { type ErrorRequestHandler, type Response } from 'express';
import { errorResponse, type FictionalApi, type LabResponse } from '@lab/fictional-api-core';

function send(res: Response, result: LabResponse) {
  if (result.status >= 400)
    res.locals.domainCode = (result.body as { error?: { code?: unknown } } | null)?.error?.code;
  res.status(result.status).set(result.headers).json(result.body);
}

/** Translate HTTP only. The core owns routing, permissions and business rules. */
export function createHttpHost(api: FictionalApi, traces?: TraceCollector) {
  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');
  app.use((req, res, next) => {
    const correlation = req.get('x-correlation-id');
    res.locals.correlationId =
      correlation && /^[a-zA-Z0-9_-]{1,80}$/.test(correlation) ? correlation : randomUUID();
    res.set('x-correlation-id', res.locals.correlationId);
    const id = req.get('x-request-id');
    res.locals.requestId = id && /^[a-zA-Z0-9_-]{1,80}$/.test(id) ? id : randomUUID();
    res.set('x-request-id', res.locals.requestId);
    res.set('cache-control', 'no-store');
    const trace = traces?.join(res.locals.correlationId, res.locals.requestId);
    if (trace) {
      const start = Date.now();
      res.once('finish', () =>
        trace(15, {
          statusCode: res.statusCode,
          errorCode: res.locals.domainCode,
          durationMs: Date.now() - start,
          method: req.method,
          path: req.path,
          headers: { authorization: req.get('authorization'), 'x-channel': req.get('x-channel') },
        }),
      );
    }
    next();
  });
  app.use(express.json({ limit: '32kb', inflate: false }));
  app.use(async (req, res) => {
    const result = await api.handle({
      method: req.method,
      path: req.path,
      headers: {
        'x-correlation-id': res.locals.correlationId,
        authorization: req.get('authorization'),
        'x-channel': req.get('x-channel'),
        'x-request-id': res.locals.requestId,
        'idempotency-key': req.get('idempotency-key'),
      },
      body: req.body,
    });
    send(res, result);
  });

  // Parser errors can contain the entire submitted body. Never send or log it.
  const failure: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) return next(error);
    const id: string = res.locals.requestId;
    if (error.type === 'entity.too.large') {
      send(res, errorResponse(413, 'body_too_large', 'The body exceeds 32 KiB.', id));
    } else if (error.type === 'entity.parse.failed') {
      send(res, errorResponse(400, 'invalid_json', 'Expected a JSON object or array.', id));
    } else if (error.type === 'encoding.unsupported' || error.type === 'charset.unsupported') {
      send(res, errorResponse(415, 'unsupported_encoding', 'Use uncompressed UTF-8 JSON.', id));
    } else {
      console.error(api.serviceName, id, 'HTTP request failed');
      send(res, errorResponse(500, 'internal_error', 'An unexpected error occurred.', id));
    }
  };
  app.use(failure);
  return app;
}
