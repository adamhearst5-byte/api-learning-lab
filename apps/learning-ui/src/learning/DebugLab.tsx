import { LabLink } from '../links';
import { Terms } from './Terms';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Bug, CheckCircle2, ChevronRight, Play, RotateCcw } from 'lucide-react';
import { safeCode, type Trace } from '@lab/request-tracing';
import { sessionHeaders, type Role } from '../client';
import './debug.css';

type Input = { role: Role | 'none'; id: string; field: 'fullName' | 'displayName' | 'programme' };
const base: Input = { role: 'adviser', id: 'learner-001', field: 'displayName' };
const layers = [
  'Caller check',
  'GraphQL schema',
  'Resolver input',
  'Record access',
  'REST service',
] as const;
type Change = [string, Partial<Input>];
interface Drill {
  title: string;
  symptom: string;
  request: Partial<Input>;
  layer: (typeof layers)[number];
  status: number;
  code: string;
  explain: string;
  hint: string;
  changes: Change[];
}

const otherField: Change = ['Ask for programme instead', { field: 'programme' }];
const otherId: Change = ['Request learner-003 instead', { id: 'learner-003' }];
const drills: Drill[] = [
  {
    title: 'A renamed field',
    symptom: 'The profile card stopped working after an edit to the query.',
    request: { field: 'fullName' },
    layer: 'GraphQL schema',
    status: 400,
    code: 'GRAPHQL_VALIDATION_FAILED',
    explain:
      'The schema exposes displayName. GraphQL checks the field name before it calls a resolver.',
    hint: 'Changing the record cannot add a field to the schema.',
    changes: [otherId, ['Ask for displayName', { field: 'displayName' }]],
  },
  {
    title: 'A fresh tab',
    symptom: 'After a simulated sign-out, even a known profile fails to load.',
    request: { role: 'none' },
    layer: 'Caller check',
    status: 401,
    code: 'UNAUTHENTICATED',
    explain:
      'The host needs a recognised demo identity before GraphQL can run. An anonymous request has no readable server trace.',
    hint: 'The same role check applies to every profile field.',
    changes: [['Choose the demo adviser', { role: 'adviser' }], otherField],
  },
  {
    title: 'A shortened ID',
    symptom: 'A record number copied from a report gives no result.',
    request: { id: '001' },
    layer: 'Resolver input',
    status: 200,
    code: 'BAD_USER_INPUT',
    explain:
      'GraphQL accepts a string for ID. The resolver then checks the lab format learner-NNN. The value fails that check before any REST lookup. The trace records the error at stage 18 when the resolver finishes.',
    hint: 'The learner ID format is independent of the field selected.',
    changes: [otherField, ['Use the full ID learner-001', { id: 'learner-001' }]],
  },
  {
    title: 'A different caseload',
    symptom: 'The read-only adviser can open learner-001 but this file is unavailable.',
    request: { role: 'reader', id: 'learner-002' },
    layer: 'Record access',
    status: 200,
    code: 'FORBIDDEN',
    explain:
      'The reader passes the scope check. The assignment check stops this lookup because learner-002 is outside their caseload. Test a permitted record without changing roles.',
    hint: 'Keep the same role. Which record can this reader access?',
    changes: [['Open the assigned learner-001', { id: 'learner-001' }], otherField],
  },
  {
    title: 'A stale reference',
    symptom: 'An old link still points to an assigned ID but the profile is missing.',
    request: { id: 'learner-999' },
    layer: 'REST service',
    status: 200,
    code: 'NOT_FOUND',
    explain:
      'The lab deliberately assigns learner-999 without adding a matching record. The profile service returns 404. GraphQL reports a field error in an HTTP 200 response. Check a known ID to isolate the stale link.',
    hint: 'Try a known record to confirm the service works. The stale link still needs to be corrected or removed.',
    changes: [otherField, otherId],
  },
];
function documentFor(input: Input) {
  return `query ReadProfile($id: ID!) {
  learnerProfile(learnerId: $id) { ${input.field} }
}`;
}
type Evidence = {
  status: number;
  code?: string;
  result: string;
  valid: boolean;
  trace: string;
  id: string;
};
async function read(input: Input, signal: AbortSignal): Promise<Evidence> {
  const id = crypto.randomUUID();
  const identity = input.role === 'none' ? undefined : sessionHeaders(input.role);
  const response = await fetch('/graphql', {
    method: 'POST',
    cache: 'no-store',
    signal,
    headers: {
      ...identity,
      'content-type': 'application/json',
      'x-channel': 'LEARNING_PORTAL',
      'x-correlation-id': id,
    },
    body: JSON.stringify({ query: documentFor(input), variables: { id: input.id } }),
  });
  const body = await response.json();
  if (!body || typeof body !== 'object' || (!('data' in body) && !Array.isArray(body.errors)))
    throw Error();
  const code = body.errors?.length ? safeCode(body.errors[0]?.extensions?.code) : undefined;
  const profile = body.data?.learnerProfile;
  const value = profile?.[input.field];
  const valid = response.status === 200 && !code && typeof value === 'string' && !!value;
  const result = valid
    ? input.field + ' returned'
    : profile === null
      ? 'learnerProfile = null'
      : 'No usable profile';
  let trace = identity ? 'Trace unavailable' : 'No signed-in session';
  if (identity) {
    try {
      const res = await fetch('/learning/traces/' + id, {
        headers: identity,
        cache: 'no-store',
        signal,
      });
      if (res.ok) {
        const data: Trace = await res.json();
        const events = data.events.filter((e) => e.traceId === id);
        const rest = events.find((e) => e.stage === 15);
        const failure = events.find((e) => e.status === 'error');
        const checks = events
          .filter((e) => e.stage === 9 && e.safeInput.check)
          .map((e) => e.safeInput.check + ' ' + e.safeOutput.decision);
        if (events.length)
          trace = [
            ...checks,
            rest
              ? 'REST ' + rest.statusCode
              : data.truncated
                ? 'Incomplete trace'
                : 'No REST call recorded',
            failure ? 'First error event at stage ' + failure.stage : null,
          ]
            .filter(Boolean)
            .join(' · ');
      }
    } catch {
      // Trace evidence is optional. Keep the GraphQL observation available.
    }
  }
  return { id, status: response.status, code, valid, trace, result };
}
function Report({ value, label }: { value: Evidence; label: string }) {
  return (
    <div className="dbg-report">
      <strong>
        {label} · HTTP {value.status}
      </strong>
      <code>{value.code ?? 'No GraphQL errors'}</code>
      <div>{value.result}</div>
      <small>{value.trace}</small>
      <details>
        <summary>Correlation ID</summary>
        {value.id}
      </details>
    </div>
  );
}

function Investigation({
  drill,
  solved,
  next,
}: {
  drill: Drill;
  solved: () => void;
  next: () => void;
}) {
  const [guess, predict] = useState<string>();
  const [before, observe] = useState<Evidence>();
  const [after, compare] = useState<Evidence>();
  const [change, choose] = useState<number>();
  const [busy, wait] = useState(false);
  const [offline, warn] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const input = { ...base, ...drill.request };
  const expected = before?.status === drill.status && before.code === drill.code;
  async function run(fix?: number) {
    if (pending.current) return;
    const control = new AbortController();
    pending.current = control;
    wait(true);
    warn(false);
    compare(undefined);
    choose(fix);
    try {
      const result = await read(
        { ...input, ...(fix === undefined ? {} : drill.changes[fix]![1]) },
        AbortSignal.any([control.signal, AbortSignal.timeout(10000)]),
      );
      if (control.signal.aborted) return;
      if (fix === undefined) observe(result);
      else {
        compare(result);
        if (result.valid) solved();
      }
    } catch {
      if (!control.signal.aborted) warn(true);
    } finally {
      pending.current = null;
      if (!control.signal.aborted) wait(false);
    }
  }
  return (
    <section className="dbg-case">
      <h2>{drill.title}</h2>
      <p>
        <Terms text={drill.symptom} />
      </p>
      <div className="dbg-request">
        <div>
          POST /graphql ·{' '}
          {input.role === 'none'
            ? 'Signed out'
            : input.role === 'reader'
              ? 'Read-only adviser'
              : 'Demo adviser'}
        </div>
        <pre>
          {documentFor(input)}
          {'\n\n'}
          {JSON.stringify({ id: input.id })}
        </pre>
      </div>
      <fieldset disabled={busy || !!before}>
        <legend>1. Where will this request first fail?</legend>
        <div className="dbg-choices">
          {layers.map((layer) => (
            <button key={layer} aria-pressed={guess === layer} onClick={() => predict(layer)}>
              {layer}
            </button>
          ))}
        </div>
      </fieldset>
      {!before && (
        <button className="primary" disabled={!guess || busy} onClick={() => void run()}>
          <Play />
          {busy ? 'Running…' : 'Run request'}
        </button>
      )}
      {before && (
        <>
          <div aria-live="polite" className="dbg-comparison">
            <Report value={before} label="Original" />
            {after && <Report value={after} label="Replay" />}
          </div>
          {expected ? (
            <>
              <p>
                <strong>
                  {guess === drill.layer
                    ? 'Correct prediction.'
                    : 'First failure · ' + drill.layer + '.'}
                </strong>{' '}
                {drill.explain}
              </p>
              <fieldset disabled={busy || after?.valid}>
                <legend>2. Change one thing and replay</legend>
                <div className="dbg-choices">
                  {drill.changes.map(([label], i) => (
                    <button key={label} aria-pressed={change === i} onClick={() => void run(i)}>
                      <Play />
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>
            </>
          ) : (
            <p role="status">
              The server returned a different outcome from this exercise. Check the lab version and
              retry before drawing a conclusion.
            </p>
          )}
          <div role="status">
            {busy ? (
              'Checking the replay…'
            ) : after?.valid ? (
              <strong className="dbg-good">
                <CheckCircle2 /> Fixed. The profile field now has a value.
              </strong>
            ) : (
              after && (
                <p>
                  {after.code === drill.code
                    ? drill.hint
                    : 'The response changed, but the profile still failed. Check the new code before trying again.'}
                </p>
              )
            )}
          </div>
          <div className="dbg-actions">
            <button
              disabled={busy}
              onClick={() => {
                observe(undefined);
                compare(undefined);
                choose(undefined);
                predict(undefined);
                warn(false);
              }}
            >
              <RotateCcw />
              Start over
            </button>
            {after?.valid && (
              <button className="primary" onClick={next}>
                Next case
                <ArrowRight />
              </button>
            )}
          </div>
        </>
      )}
      {offline && <p role="alert">No usable response. Reload the lab and retry.</p>}
    </section>
  );
}

export function DebugLab() {
  const [selected, select] = useState(0);
  const [fixed, mark] = useState<number[]>([]);
  return (
    <section className="dbg">
      <h1>Debugging lab</h1>
      <p>
        Predict the failure, run the broken request and test a fix. All five cases use real,
        read-only requests with fictional data.
      </p>
      <div className="dbg-layout">
        <div className="dbg-list">
          <strong>
            <Bug />
            Cases
          </strong>
          <small>
            {fixed.length} of {drills.length} fixed this visit
          </small>
          {drills.map((item, i) => (
            <button
              key={item.title}
              aria-current={selected === i ? 'step' : undefined}
              onClick={() => select(i)}
            >
              {fixed.includes(i) ? (
                <CheckCircle2 className="dbg-good" aria-label="Fixed" />
              ) : (
                <span>{i + 1}</span>
              )}
              {item.title}
              <ChevronRight />
            </button>
          ))}
          <LabLink href="/learn/lesson/errors">
            Review error handling <ArrowRight />
          </LabLink>
          <LabLink href="/learn/tests">
            Test response contracts <ArrowRight />
          </LabLink>
        </div>
        <Investigation
          key={selected}
          drill={drills[selected]!}
          solved={() => mark((prev) => (prev.includes(selected) ? prev : [...prev, selected]))}
          next={() => select((selected + 1) % drills.length)}
        />
      </div>
    </section>
  );
}
