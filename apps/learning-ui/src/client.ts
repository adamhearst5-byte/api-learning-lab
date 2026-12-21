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

export const usePortal = create<PortalState>((set) => ({
  role: 'adviser',
  learner: 'learner-001',
  activity: [],
  sessions: {},
  setRole: (role) => set({ role, activity: [], sessions: {}, learner: 'learner-001' }),
  select: (learner) => set({ learner }),
  setSession: (learner, id) => set((state) => ({ sessions: { ...state.sessions, [learner]: id } })),
}));

// Account changes create a separate cache. A late reply from the old client
// cannot write into the new account's cache or activity history.
export function portalClient(role: Role, fetcher: typeof fetch = fetch) {
  let history = usePortal.getState().activity;
  const metadata = new ApolloLink((operation, forward) => {
    const id = crypto.randomUUID();
    const start = performance.now();
    operation.setContext({
      headers: {
        authorization: 'Bearer demo-' + role,
        'x-channel': 'LEARNING_PORTAL',
        'x-correlation-id': id,
      },
    });
    function record(errors: string[]) {
      if (usePortal.getState().activity !== history) return;
      const status = operation.getContext().response?.status;
      history = [
        {
          name: operation.operationName ?? 'GraphQL',
          id,
          duration: Math.round(performance.now() - start),
          status,
          errors,
        },
        ...history,
      ].slice(0, 20);
      usePortal.setState({ activity: history });
    }
    return forward(operation).pipe(
      tap({
        next: (result) =>
          record(result.errors?.map((e) => String(e.extensions?.code ?? 'GRAPHQL_ERROR')) ?? []),
        error: () => record(['REQUEST_FAILED']),
      }),
    );
  });
  return new ApolloClient({
    cache: new InMemoryCache({
      typePolicies: {
        LearnerProfile: { keyFields: ['learnerId'] },
        StudyModule: { keyFields: false },
        SupportRequest: { keyFields: ['requestId'] },
        Session: { keyFields: ['sessionId'] },
        Notification: { keyFields: ['notificationId'] },
      },
    }),
    link: ApolloLink.from([metadata, new HttpLink({ uri: '/graphql', fetch: fetcher })]),
  });
}
