// This model describes one BFF instance behind an edge. All timings are invented.
// Operations produce allowlisted observations only. No request bodies or headers enter the log.
export const routes = {
  gateway: {
    title: 'Gateway',
    nodes: ['Outbound gateway', 'Catalogue API'],
    detail:
      'The BFF sends its application grant through a second gateway. The gateway checks the audience and quota before forwarding the call.',
  },
  direct: {
    title: 'Direct',
    nodes: ['Catalogue API'],
    detail:
      'The BFF calls the catalogue directly. The catalogue still checks the grant. The inbound gateway stays in place.',
  },
  stub: {
    title: 'Stub',
    nodes: ['In-memory fixture'],
    detail:
      'A stub returns a fixed example inside the BFF. A successful test here tells you nothing about catalogue availability.',
  },
};

export type Route = keyof typeof routes;
type Phase = 'running' | 'draining' | 'stopped';
type Result = 'OK' | 'SERVICE_UNAVAILABLE' | 'NOT_READY';
type Request = { route: Route; id: number };

interface Event {
  service: string;
  status: number;
  durationMs: number;
}
export interface Observation extends Request {
  result: Result;
  events: Event[];
  lesson: string;
}

export interface Monitor {
  route: Route;
  phase: Phase;
  catalogueDown: boolean;
  pending?: Request;
  sequence: number;
  completed: number;
  failures: number;
  elapsed: number;
  recent: Observation[];
}

export const initial: Monitor = {
  route: 'gateway',
  phase: 'running',
  catalogueDown: false,
  sequence: 0,
  completed: 0,
  failures: 0,
  elapsed: 0,
  recent: [],
};

export function probes(s: Monitor) {
  const alive = s.phase !== 'stopped';
  const ready = s.phase === 'running' && (!s.catalogueDown || s.route === 'stub');
  return {
    alive,
    ready,
    reason: !alive
      ? 'The BFF has stopped. Nginx can still reply but there is no process to probe.'
      : s.phase === 'draining'
        ? 'The BFF is alive while the held request finishes. New work is refused.'
        : !ready
          ? 'The BFF process is alive but its catalogue check failed. A new request stops at the edge.'
          : s.catalogueDown
            ? 'This stub needs no catalogue. The catalogue is still down.'
            : 'The process is alive and its required dependencies are available.',
  };
}

type Action =
  | { type: 'route'; route: Route }
  | { type: 'run' | 'outage' | 'recover' | 'hold' | 'release' | 'stop' | 'start' | 'reset' };

function observe(request: Request, result: Result, phase: Phase): Observation {
  const events: Event[] = [];
  function record(service: string, status: number, durationMs: number) {
    events.push({ service, status, durationMs });
  }
  if (result === 'NOT_READY') {
    record('Nginx', 503, 1);
    return {
      ...request,
      result,
      events,
      lesson:
        phase === 'running'
          ? 'The readiness check has removed this BFF from service. A fresh request gets HTTP 503 before GraphQL runs. Restore the catalogue and retry.'
          : 'The edge returned HTTP 503 without dispatching new work. Look for the missing BFF entry in the log.',
    };
  }

  // Completion order. Parent durations include the work of their children.
  const { route } = request;
  const down = result === 'SERVICE_UNAVAILABLE';
  const inner = route === 'stub' ? 1 : down ? 48 : 12;
  record(route === 'stub' ? 'Fixture' : 'Catalogue', down ? 503 : 200, inner);
  if (route === 'gateway') record('Outbound gateway', down ? 503 : 200, inner + 4);
  const elapsed = inner + (route === 'gateway' ? 4 : 0);
  record('BFF', 200, elapsed + 5);
  record('Inbound gateway', 200, elapsed + 7);
  record('Nginx', 200, elapsed + 8);
  return {
    ...request,
    result,
    events,
    lesson: down
      ? 'A request was already running when the catalogue returned 503. The BFF returned HTTP 200 with a GraphQL field error. Now try another request while readiness is down.'
      : route === 'stub'
        ? 'The stub supplied a result. Check the log for the missing catalogue call.'
        : 'The catalogue supplied a result. Match the correlation ID across services. Each parent duration includes the call it waited for.',
  };
}

function complete(s: Monitor, request: Request, result: Result): Monitor {
  const observation = observe(request, result, s.phase);
  return {
    ...s,
    completed: s.completed + 1,
    failures: s.failures + Number(result !== 'OK'),
    elapsed: s.elapsed + observation.events.at(-1)!.durationMs,
    recent: [observation, ...s.recent].slice(0, 6),
  };
}

export function operate(s: Monitor, action: Action): Monitor {
  const { ready } = probes(s);
  switch (action.type) {
    case 'reset':
      return initial;
    case 'route':
      return s.pending || s.phase !== 'running' ? s : { ...s, route: action.route };
    case 'stop':
      return { ...s, phase: s.pending ? 'draining' : 'stopped' };
    case 'start':
      return s.phase === 'stopped' ? { ...s, phase: 'running' } : s;
    case 'recover':
      return { ...s, catalogueDown: false };
    case 'release':
      if (!s.pending) return s;
      return complete(
        {
          ...s,
          pending: undefined,
          phase: s.phase === 'draining' ? 'stopped' : s.phase,
        },
        s.pending,
        'OK',
      );
    case 'hold':
    case 'outage':
    case 'run': {
      const id = s.sequence + 1;
      const state = { ...s, sequence: id };
      const request = { id, route: s.route };
      if (action.type === 'hold') {
        return ready && !s.pending ? { ...state, pending: request } : s;
      }
      if (action.type === 'outage') {
        if (!ready || s.pending || s.catalogueDown) return s;
        return complete(
          { ...state, catalogueDown: true },
          request,
          s.route === 'stub' ? 'OK' : 'SERVICE_UNAVAILABLE',
        );
      }
      return complete(state, request, ready ? 'OK' : 'NOT_READY');
    }
  }
}

// Build log records explicitly. Unknown fields on a service event must never be copied.
export function logs(record: Observation) {
  return record.events
    .map(({ service, status, durationMs }) =>
      JSON.stringify({
        correlationId: 'lab-' + record.id,
        service,
        status,
        durationMs,
        ...(service === 'BFF' &&
          record.result === 'SERVICE_UNAVAILABLE' && { fieldError: record.result }),
      }),
    )
    .join('\n');
}
