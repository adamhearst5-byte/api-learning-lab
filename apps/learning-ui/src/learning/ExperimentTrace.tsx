import { useState } from 'react';
import { Activity as Pulse } from 'lucide-react';
import { Journey } from '../ActivityLog';
import { Dialog } from '../common';
import { event } from '@lab/request-tracing';
import type { Role, Activity } from '../client';

export function ExperimentTrace({ role, entry }: { role: Role; entry: Activity }) {
  const [path, setPath] = useState('');
  // This result has committed to the experiment view, independently of the sandbox.
  const [shown] = useState(() => Date.now());
  const activity = {
    ...entry,
    events: [
      ...entry.events,
      event(
        entry.id,
        22,
        { operation: entry.name, decision: entry.events.at(-1)?.safeOutput.decision },
        Math.max(shown, entry.events.at(-1)?.timestamp ?? 0),
      ),
    ],
  };
  return (
    <>
      <button type="button" onClick={() => setPath('/learn/trace')}>
        <Pulse />
        View trace
      </button>
      {path && (
        <Dialog title="Request trace" className="trace" onClose={() => setPath('')}>
          <Journey
            key={entry.id}
            role={role}
            entry={activity}
            inspect={path === '/learn/inspector'}
            navigate={setPath}
          />
        </Dialog>
      )}
    </>
  );
}
