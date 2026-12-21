import { lazy, Suspense, type ComponentProps } from 'react';
// Keep the Apollo client and GraphQL parser out of the dashboard bundle.
const LiveExperiment = lazy(async () => ({ default: (await import('./Experiment')).Experiment }));
export function Experiment(props: ComponentProps<typeof LiveExperiment>) {
  return (
    <Suspense fallback={<p role="status">Loading the request editor…</p>}>
      <LiveExperiment {...props} />
    </Suspense>
  );
}
