import { Ask } from './tutor/Ask';
import { labUrl, currentPath, inBrowser } from './links';
import { useApolloClient } from '@apollo/client/react';
import { LearnerOverviewDocument } from './generated/portal';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, ListTree, Search } from 'lucide-react';
import { stages, type Trace, type TraceEvent } from '@lab/request-tracing';
import { sessionHeaders, usePortal, type Role, type Activity } from './client';
import { Dialog } from './common';
import './trace.css';
import { Terms } from './learning/Terms';

const timeline = '/learn/trace';
const inspector = '/learn/inspector';
export function openActivity() {
  history.replaceState(null, '', labUrl(timeline));
  window.dispatchEvent(new Event('popstate'));
}

export function ActivityLog() {
  const client = useApolloClient();
  const [running, setRunning] = useState(false);
  async function tryMissing() {
    setRunning(true);
    setSearch('');
    select('');
    try {
      await client.query({
        query: LearnerOverviewDocument,
        variables: { id: 'learner-999' },
        fetchPolicy: 'no-cache',
        errorPolicy: 'all',
      });
    } finally {
      setRunning(false);
    }
  }
  const [path, setPath] = useState(currentPath());
  const role = usePortal((s) => s.role);
  const activity = usePortal((s) => s.activity);
  const [selected, select] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const sync = () => {
      setPath(currentPath());
      select('');
      setSearch('');
    };
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  if (path !== timeline && path !== inspector) return null;
  function navigate(next: string) {
    history.replaceState(null, '', labUrl(next));
    setPath(next);
  }
  const matches = activity.filter((a) => a.id.includes(search.trim().toLowerCase()));
  const entry = matches.find((a) => a.id === selected) ?? matches[0];
  return (
    <Dialog
      title="API activity"
      className="trace"
      onClose={() => {
        navigate('/portal');
        select('');
        setSearch('');
      }}
    >
      <div className="trace-controls">
        <select
          aria-label="Recorded action"
          value={entry?.id ?? ''}
          onChange={(e) => select(e.target.value)}
        >
          {matches.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} · {a.cached ? 'Cache' : (a.errors[0] ?? 'HTTP ' + a.status)} ·{' '}
              {a.id.slice(0, 8)}
            </option>
          ))}
        </select>
        <label>
          <Search />
          <input
            aria-label="Find by correlation ID"
            placeholder="Find by correlation ID"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <button disabled={running} onClick={() => void tryMissing()}>
          {running ? 'Looking up…' : 'Try a missing learner'}
        </button>
      </div>
      {entry ? (
        <Journey
          role={role}
          key={entry.id}
          entry={entry}
          inspect={path === inspector}
          navigate={navigate}
        />
      ) : (
        <p>
          {activity.length
            ? 'No matching action in the last 20 calls for this demo role.'
            : 'Waiting for a completed action…'}
        </p>
      )}
    </Dialog>
  );
}

export function Journey({
  role,
  entry,
  inspect,
  navigate,
}: {
  role: Role;
  entry: Activity;
  inspect: boolean;
  navigate: (path: string) => void;
}) {
  const [trace, setTrace] = useState<Trace>();
  const [missing, setMissing] = useState(false);
  const [copy, setCopy] = useState('Copy');
  const [active, setActive] = useState(1);
  const id = entry.id;
  useEffect(() => {
    if (entry.cached) return;
    const controller = new AbortController();
    async function read() {
      try {
        const res = await fetch('/learning/traces/' + id, {
          headers: sessionHeaders(role),
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!res.ok) throw Error();
        const result: Trace = await res.json();
        if (!Array.isArray(result.events) || !result.events.every((e) => e.traceId === id))
          throw Error();
        if (!controller.signal.aborted) setTrace(result);
      } catch {
        if (!controller.signal.aborted) setMissing(true);
      }
    }
    void read();
    return () => controller.abort();
  }, [id, role, entry.cached]);
  const events = [
    ...entry.events.filter((e) => e.stage < 4),
    ...(trace?.events ?? []),
    ...entry.events.filter((e) => e.stage > 20),
  ];
  const first = events.find((e) => e.status === 'error');
  const unknown = !entry.cached && (!trace || trace.truncated);
  return (
    <>
      <div className="trace-id">
        <small>
          <Terms text="Correlation ID" />
        </small>
        <code>{id}</code>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(id);
              setCopy('Copied');
            } catch {
              setCopy('Select the ID to copy');
            }
          }}
        >
          <Copy />
          {copy}
        </button>
      </div>
      <div className="trace-tabs">
        <button aria-pressed={!inspect} onClick={() => navigate(timeline)}>
          <ListTree />
          Timeline
        </button>
        <button aria-pressed={inspect} onClick={() => navigate(inspector)}>
          HTTP inspector
        </button>
        {first && (
          <button
            className="trace-error"
            onClick={() => {
              setActive(first.stage);
              navigate(timeline);
            }}
          >
            First failure · {first.stage}
          </button>
        )}
        <small>
          {entry.cached ? 'Cache hit' : entry.status ? 'HTTP ' + entry.status : 'No response'} ·{' '}
          {entry.duration} ms
        </small>
      </div>
      {entry.cached ? (
        <p>
          <Terms text="Module details came from Apollo’s cache." /> This local reference has no
          server log.
        </p>
      ) : missing ? (
        <p role="status">Server trace unavailable or expired. Only browser evidence is shown.</p>
      ) : !trace ? (
        <p role="status">Loading server evidence…</p>
      ) : trace.truncated ? (
        <p>Event limit reached. Some stages may be missing.</p>
      ) : null}
      {inspect ? (
        <Inspector events={events} entry={entry} />
      ) : (
        <Timeline
          events={events}
          active={active}
          select={setActive}
          unknown={unknown}
          cached={!!entry.cached}
        />
      )}
    </>
  );
}

function Timeline({
  events,
  active,
  select,
  unknown,
  cached,
}: {
  events: TraceEvent[];
  active: number;
  select: (n: number) => void;
  unknown: boolean;
  cached: boolean;
}) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const showActive = () =>
      list.current
        ?.querySelector<HTMLButtonElement>('[aria-current="step"]')
        ?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    showActive();
    window.addEventListener('resize', showActive);
    return () => window.removeEventListener('resize', showActive);
  }, [active]);
  const items = events.filter((e) => e.stage === active);
  const sample = items.find((i) => i.status === 'error') ?? items.at(-1);
  const meta = items[0] ?? stages[active - 1]!;
  const inactive = (stage: number) =>
    unknown && stage >= 4 && stage <= 20 ? 'Unknown' : 'Skipped';
  const direct = events.some((e) => e.stage === 15) && !events.some((e) => e.stage === 14);
  return (
    <div className="trace-grid">
      <div className="trace-steps" aria-label="Request stages" ref={list}>
        {stages.map((s, i) => {
          const group = events.filter((e) => e.stage === i + 1);
          const failed = group.some((e) => e.status === 'error');
          return (
            <button
              key={i}
              aria-current={active === i + 1 ? 'step' : undefined}
              onClick={() => select(i + 1)}
              className={failed ? 'trace-error' : group.length ? '' : 'trace-muted'}
            >
              <b>{i + 1}</b>
              {s.eventType}
              <small>
                {failed
                  ? 'Error'
                  : group.length > 1
                    ? '× ' + group.length
                    : group.length
                      ? s.service
                      : inactive(i + 1)}
              </small>
            </button>
          );
        })}
      </div>
      <div className="trace-focus">
        <div className="trace-pager">
          <small>
            Stage {active} of 22 · {meta.service}
          </small>
          <button
            aria-label="Previous stage"
            disabled={active === 1}
            onClick={() => select(active - 1)}
          >
            <ChevronLeft />
          </button>
          <button
            aria-label="Next stage"
            disabled={active === 22}
            onClick={() => select(active + 1)}
          >
            <ChevronRight />
          </button>
        </div>
        <div key={active} className="trace-detail" aria-live="polite">
          <Ask
            trace={{
              stage: active,
              outcome: sample
                ? sample.status === 'error'
                  ? 'error'
                  : 'ok'
                : inactive(active) === 'Unknown'
                  ? 'unknown'
                  : 'skipped',
              http: sample?.statusCode,
            }}
          />
          <h3>{meta.eventType}</h3>
          <p>
            <Terms text={meta.explanation} />
          </p>
          {(inBrowser || meta.simulated) && (
            <strong className="trace-label">
              {inBrowser ? 'Browser simulation' : 'Local simulation'}
            </strong>
          )}
          {!items.length && (
            <p>
              {inactive(active)} ·{' '}
              {unknown
                ? 'No evidence available.'
                : cached
                  ? 'This view used the cache.'
                  : direct && [14, 16].includes(active)
                    ? 'Direct routing bypassed the gateway.'
                    : 'This action did not reach this step.'}
            </p>
          )}
          {items.map((item, i) => (
            <Evidence key={i} item={item} />
          ))}
          <small>Source</small>
          <code>
            {meta.sourceFile} · {meta.sourceSymbol}
          </code>
        </div>
      </div>
    </div>
  );
}
function Evidence({ item }: { item: TraceEvent }) {
  const { safeInput, safeOutput, safeHeaders } = item;
  return (
    <article className="trace-event">
      <strong className={item.status === 'error' ? 'trace-error' : ''}>
        {item.operation ?? item.service} {item.statusCode && '· HTTP ' + item.statusCode}{' '}
        {item.errorCode}
      </strong>
      <small>
        {new Date(item.timestamp).toISOString().slice(11, 23)} UTC · {item.durationMs} ms{' '}
        {item.attempt && '· Attempt ' + item.attempt}
      </small>
      {item.target && <code>{item.target}</code>}
      {item.requestId && <code>Request ID · {item.requestId}</code>}
      {item.nextRequestId && <code>Forwarded ID · {item.nextRequestId}</code>}
      <pre>
        {JSON.stringify({ ...safeInput, ...safeOutput, ...safeHeaders }, null, 2).replace(
          /^\{\}$/,
          '',
        )}
      </pre>
    </article>
  );
}

function Inspector({ events, entry }: { events: TraceEvent[]; entry: Activity }) {
  const hops = events
    .filter((e) => [4, 13, 15].includes(e.stage))
    .filter((e, i, list) => list.findIndex((x) => x.requestId === e.requestId) === i);
  const errors = events.filter((e) => e.stage === 18 && e.errorCode);
  return (
    <div className="trace-inspector">
      <p>
        <Terms text="Expand a row to inspect one HTTP exchange. Compare its request ID and status code with the other calls in this trace." />
      </p>
      <p>
        GraphQL errors ·{' '}
        {errors.map((e) => e.operation + ' ' + e.errorCode).join(', ') ||
          entry.errors.filter((e) => e !== 'REQUEST_FAILED').join(', ') ||
          'None observed'}
      </p>
      {!hops.length && <p>No recorded server exchanges.</p>}
      {hops.map((hop) => {
        const group = events.filter(
          (e) => e.requestId === hop.requestId && [4, 13, 14, 15, 16, 17, 19, 20].includes(e.stage),
        );
        const end = group.at(-1);
        const destination =
          hop.stage === 4 ? 'GraphQL' : group.some((e) => e.stage === 14) ? 'Gateway' : hop.target;
        const domain = group.find((e) => e.stage === 15)?.errorCode;
        return (
          <details key={hop.requestId}>
            <summary>
              {hop.safeInput.method} {hop.safeInput.path} · {destination} ·{' '}
              {end?.statusCode ? 'HTTP ' + end.statusCode : 'No HTTP status'}{' '}
              {domain && '· REST ' + domain}
            </summary>
            {group.map((item, i) => (
              <section key={i}>
                <strong>
                  {item.stage} · {item.eventType}
                </strong>
                <Evidence item={item} />
              </section>
            ))}
          </details>
        );
      })}
    </div>
  );
}
