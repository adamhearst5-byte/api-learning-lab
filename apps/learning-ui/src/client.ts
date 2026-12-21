import { event, safeCode, type TraceEvent } from '@lab/request-tracing';
import { ApolloClient, ApolloLink, HttpLink, InMemoryCache } from '@apollo/client';
import { tap } from 'rxjs';
import { create } from 'zustand';

export type Role = 'adviser' | 'reader';
export interface Activity {
  id: string;
  name: string;
  duration: number;
  status?: number;
  errors: string[];
  events: TraceEvent[];
  cached?: boolean;
}

interface PortalState {
  role: Role;
  learner: string;
  activity: Activity[];
  sessions: Record<string, string>;
  setRole: (role: Role) => void;
  select: (id: string) => void;
  setSession: (learner: string, id: string) => void;
}

// Keep this ephemeral session value out of UI state, URLs and recorded events.
let sessionKey = crypto.randomUUID();
export function sessionHeaders(role: Role) {
  return { authorization: 'Bearer demo-' + role, 'x-lab-session': sessionKey };
}
export const usePortal = create<PortalState>((set) => ({
  role: 'adviser',
  learner: 'learner-001',
  activity: [],
  sessions: {},
  setRole: (role) => {
    sessionKey = crypto.randomUUID();
    set({
      role,
      activity: [],
      sessions: {},
      learner: 'learner-001',
    });
  },
  select: (learner) => set({ learner }),
  setSession: (learner, id) => set((state) => ({ sessions: { ...state.sessions, [learner]: id } })),
}));

function append(entry: Activity) {
  usePortal.setState((s) => ({ activity: [entry, ...s.activity].slice(0, 20) }));
}

export function recordModuleView() {
  const id = crypto.randomUUID();
  const operation = 'LearnerOverview';
  append({
    id,
    name: 'Module details',
    duration: 0,
    cached: true,
    errors: [],
    events: [
      event(id, 1, { operation }),
      event(id, 2, { operation, decision: 'cached' }),
      event(id, 21, { operation, decision: 'cached' }),
    ],
  });
}

// Account changes create a separate cache and a fresh in-memory trace session.
export function portalClient(
  role: Role,
  fetcher: typeof fetch = fetch,
  publish: (entry: Activity) => void = append,
) {
  const session = sessionHeaders(role);
  const metadata = new ApolloLink((operation, forward) => {
    const id = crypto.randomUUID();
    const start = performance.now();
    const name = operation.operationName;
    const headers = {
      ...session,
      'x-channel': 'LEARNING_PORTAL',
      'x-correlation-id': id,
    };
    const events = [
      event(id, 1, { operation: name, inputCount: Object.keys(operation.variables).length }),
      event(id, 2, { operation: name, decision: 'network' }),
      event(id, 3, { operation: name, decision: role, headers, method: 'POST', path: '/graphql' }),
    ];
    operation.setContext({ headers });
    function record(errors: string[], partial = false) {
      if (session['x-lab-session'] !== sessionKey) return;
      const response = operation.getContext().response as Response | undefined;
      const status = response?.status;
      const duration = Math.round(performance.now() - start);
      publish({
        name: events[0]?.operation ?? 'GraphQL',
        id,
        duration,
        status,
        errors,
        events: [
          ...events,
          event(id, 21, {
            operation: name,
            errors: errors.length,
            decision: partial ? 'partial' : errors.length ? 'failed' : 'received',
            errorCode: errors[0],
            statusCode: status,
            durationMs: duration,
            requestId: response?.headers.get('x-request-id') ?? undefined,
          }),
        ],
      });
    }
    return forward(operation).pipe(
      tap({
        next: (result) =>
          record(
            result.errors
              ?.slice(0, 20)
              .map((e) => safeCode(e.extensions?.code ?? 'GRAPHQL_ERROR')) ?? [],
            !!result.errors?.length &&
              !!result.data &&
              Object.values(result.data).some((v) => v != null),
          ),
        error: () => record(['REQUEST_FAILED']),
      }),
    );
  });
  return new ApolloClient({
    cache: new InMemoryCache({
      typePolicies: {
        LearnerProfile: { keyFields: ['learnerId'] },
        StudyModule: { keyFields: false },
        StudyProgress: { keyFields: false },
        SupportRequest: { keyFields: ['requestId'] },
        Session: { keyFields: ['sessionId'] },
        Notification: { keyFields: ['notificationId'] },
      },
    }),
    link: ApolloLink.from([metadata, new HttpLink({ uri: '/graphql', fetch: fetcher })]),
  });
}
