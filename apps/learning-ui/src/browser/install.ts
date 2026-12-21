import { createContext, type Dependencies } from '@lab/bff-core';
import { isId, TraceCollector, type TraceEvent } from '@lab/request-tracing';
import { runOperation } from './operation';
import { browserServices } from './services';

// Only fictional accounts are available in the browser build. The absent
// learner remains assigned so the missing-record exercise reaches REST.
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

function simulated(event: TraceEvent): TraceEvent {
  const base = { ...event, simulated: true };
  switch (event.stage) {
    case 4:
      return {
        ...base,
        sourceFile: 'apps/learning-ui/src/browser/install.ts',
        sourceSymbol: 'handle',
        explanation:
          'The browser handles POST /graphql in memory and applies a 32 KiB request limit.',
      };
    case 5:
      return {
        ...base,
        sourceFile: 'apps/learning-ui/src/browser/install.ts',
        sourceSymbol: 'advisers',
      };
    case 7:
      return {
        ...base,
        sourceFile: 'apps/learning-ui/src/browser/operation.ts',
        sourceSymbol: 'runOperation',
        explanation:
          'GraphQL.js parses and validates the operation using the same schema as the local BFF.',
      };
    case 8:
    case 18:
      return {
        ...base,
        sourceFile: 'apps/learning-ui/src/browser/operation.ts',
        sourceSymbol: 'instrument',
      };
    case 15:
      return {
        ...base,
        sourceFile: 'apps/learning-ui/src/browser/services.ts',
        sourceSymbol: 'browserServices',
      };
    case 19:
      return {
        ...base,
        sourceFile: 'apps/learning-ui/src/browser/operation.ts',
        sourceSymbol: 'runOperation',
        explanation:
          'GraphQL.js combines the requested fields and errors. HTTP 200 can still carry GraphQL errors.',
      };
    case 20:
      return {
        ...base,
        sourceFile: 'apps/learning-ui/src/browser/install.ts',
        sourceSymbol: 'handle',
        explanation:
          'The browser creates a simulated HTTP response with both IDs. No server or network is involved.',
      };
    default:
      return base;
  }
}

async function handle(req: Request, services: Dependencies, traces: TraceCollector) {
  const url = new URL(req.url);
  const page = new URL(location.href);
  const headers = new Headers({ 'cache-control': 'no-store' });
  const empty = (status: number) => new Response(null, { status, headers });
  // File pages can report an opaque Location.origin. Compare like URL
  // objects and account for the drive prefix retained by Windows file URLs.
  if (url.protocol !== page.protocol || url.host !== page.host) return empty(404);
  const pathname =
    page.protocol === 'file:' ? url.pathname.replace(/^\/[A-Za-z]:\//, '/') : url.pathname;
  const authorization = req.headers.get('authorization') ?? '';
  const adviser = advisers.get(authorization);
  const session = req.headers.get('x-lab-session');
  const key = adviser && isId(session) ? adviser.adviserId + ':' + session : undefined;
  if (pathname.startsWith('/learning/traces/')) {
    if (req.method !== 'GET') return empty(405);
    if (!adviser) return empty(401);
    const id = pathname.slice('/learning/traces/'.length);
    const trace = key && isId(id) && traces.read(key, id);
    if (!trace) return empty(404);
    return Response.json(
      { events: trace.events.map(simulated), truncated: trace.truncated },
      { headers },
    );
  }
  if (pathname !== '/graphql') return empty(404);
  if (req.method !== 'POST') return empty(405);
  const start = Date.now();
  const id = req.headers.get('x-correlation-id');
  const correlationId = id && /^[a-zA-Z0-9_-]{1,80}$/.test(id) ? id : crypto.randomUUID();
  const refs = { correlationId, requestId: crypto.randomUUID() };
  headers.set('x-correlation-id', correlationId);
  headers.set('x-request-id', refs.requestId);
  const reject = (status: number, code: string, message: string) =>
    Response.json({ errors: [{ message, extensions: { ...refs, code } }] }, { headers, status });
  if (!adviser) {
    headers.set('www-authenticate', 'Bearer');
    return reject(401, 'UNAUTHENTICATED', 'Choose a local adviser.');
  }
  const channel = req.headers.get('x-channel') ?? undefined;
  const trace = key ? traces.start(key, correlationId, refs.requestId) : undefined;
  trace?.(4, {
    method: req.method,
    path: pathname,
    headers: { authorization, 'x-channel': channel },
  });
  trace?.(5, { decision: adviser.scopes.includes('portal.write') ? 'adviser' : 'reader' });
  let status = 500;
  try {
    const raw = await req.text();
    req.signal.throwIfAborted();
    if (new TextEncoder().encode(raw).length > 32768) {
      status = 413;
      return reject(status, 'BAD_REQUEST', 'Check the JSON request.');
    }
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      status = 400;
      return reject(status, 'BAD_REQUEST', 'Check the JSON request.');
    }
    const context = createContext(services, { ...adviser, correlationId, channel, trace });
    const result = await runOperation(body, context, refs);
    status = result.status;
    return Response.json(result.body, { status, headers });
  } catch {
    req.signal.throwIfAborted();
    return reject(500, 'INTERNAL_SERVER_ERROR', 'An unexpected error occurred.');
  } finally {
    trace?.(20, { statusCode: status, durationMs: Date.now() - start });
  }
}

// This adapter belongs only to the static build. Never retry an unrecognised
// path, a rejected credential or a failed operation over the network.
export function installBrowserLab() {
  const traces = new TraceCollector();
  const services = browserServices(traces);
  const previous = globalThis.fetch;
  const local: typeof fetch = async (input, init) => {
    const source = input instanceof Request ? input : new URL(String(input), location.href);
    const req = new Request(source, init);
    req.signal.throwIfAborted();
    const response = await handle(req, services, traces);
    req.signal.throwIfAborted();
    return response;
  };
  globalThis.fetch = local;
  return () => {
    if (globalThis.fetch === local) globalThis.fetch = previous;
  };
}
