import { useReducer, useState } from 'react';
import { Activity, ArrowRight, Play, RotateCcw } from 'lucide-react';
import { Terms } from './Terms';
import { initial, logs, operate, probes, routes, type Monitor, type Route } from './ops/model';
import { ReleaseReview } from './ops/ReleaseReview';
import './ops.css';

const targets = [
  {
    label: 'Nginx · 127.0.0.1:8080/graphql',
    outcome:
      'Route available. Nginx forwards this path to the inbound gateway. Authentication and request limits still apply.',
  },
  {
    label: 'Nginx · 127.0.0.1:8080/metrics',
    outcome:
      'HTTP 404. The edge has no public route for metrics. An internal monitor can read the counters.',
  },
  {
    label: 'Catalogue · 127.0.0.1:4102',
    outcome:
      'No connection. The catalogue port is private in this model. The browser receives no HTTP response.',
  },
];

function Network({
  route,
  select,
  locked,
}: {
  route: Route;
  select: (route: Route) => void;
  locked: boolean;
}) {
  const [target, setTarget] = useState(0);
  const [tested, setTested] = useState(false);
  const selected = targets[target]!;
  return (
    <section className="ops-card">
      <h2>1. Map the network</h2>
      <p>
        <Terms text="Docker Compose describes services and their connections. In this model only Nginx" />
        , the front door, publishes a port on your computer. Compare the three routes from the BFF.
      </p>
      <div className="ops-actions" role="group" aria-label="Downstream route">
        {(Object.keys(routes) as Route[]).map((r) => (
          <button key={r} disabled={locked} aria-pressed={r === route} onClick={() => select(r)}>
            {routes[r].title}
          </button>
        ))}
      </div>
      <ol className="ops-path" aria-label="Configured request path">
        {['Browser', 'Nginx · 8080', 'Inbound gateway', 'BFF', ...routes[route].nodes].map(
          (node, i) => (
            <li key={node}>
              {i !== 0 && <ArrowRight aria-hidden="true" />}
              <span>{node}</span>
            </li>
          ),
        )}
      </ol>
      <p>
        <Terms text={routes[route].detail} />
      </p>
      <div className="ops-actions">
        <label htmlFor="ops-route">From the browser</label>
        <select
          id="ops-route"
          value={target}
          onChange={(e) => {
            setTarget(Number(e.target.value));
            setTested(false);
          }}
        >
          {targets.map((t, i) => (
            <option key={i} value={i}>
              {t.label}
            </option>
          ))}
        </select>
        <button onClick={() => setTested(true)}>Check route</button>
      </div>
      <p role="status">
        {tested
          ? selected.outcome
          : 'Which of these destinations can the browser reach? This checks the network configuration only.'}
      </p>
      <details>
        <summary>Compare the simulated configuration in your IDE</summary>
        <p>
          These excerpts illustrate the model. The real Node development servers expose additional
          local ports for practice.
        </p>
        <pre>{`# Compose excerpt
services:
  edge:
    image: nginx
    ports: ["127.0.0.1:8080:80"]
  catalogue:
    image: fictional-catalogue
    expose: ["4102"]`}</pre>
        <pre>{`# Nginx routing excerpt
location = /graphql {
  proxy_pass http://inbound:4106;
}
location = /metrics {
  return 404;
}`}</pre>
        <p>
          Look in <code>apps/learning-ui/src/learning/ops/model.ts</code> for the simulated routes.
          In <code>apps/demo-bff/src/start.ts</code>, find where the local development server
          selects its transport.
        </p>
      </details>
    </section>
  );
}

function Evidence({ state }: { state: Monitor }) {
  const latest = state.recent[0];
  return (
    <section className="ops-card ops-evidence">
      <h2>
        <Activity aria-hidden="true" /> Internal monitor
      </h2>
      <p>
        The monitor counts every completed module request, including refused calls and GraphQL
        errors. Durations are illustrative.
      </p>
      <dl className="ops-metrics">
        <div>
          <dt>Finished</dt>
          <dd>{state.completed}</dd>
        </div>
        <div>
          <dt>Failed</dt>
          <dd>{state.failures}</dd>
        </div>
        <div>
          <dt>Mean total</dt>
          <dd>{state.completed ? (state.elapsed / state.completed).toFixed(1) + ' ms' : '—'}</dd>
        </div>
      </dl>
      <div role="status" className="ops-response">
        {latest ? (
          <>
            <strong>
              lab-{latest.id} · {routes[latest.route].title} · HTTP {latest.events.at(-1)!.status}
            </strong>
            <code>{latest.result}</code>
            <p>
              <Terms text={latest.lesson} />
            </p>
          </>
        ) : (
          'Run a module request to see its outcome here.'
        )}
      </div>
      <h3>Redacted logs</h3>
      <p>
        Expand a request to trace the replies in completion order. The latest six are kept. Only
        approved fields appear.
      </p>
      {state.recent.map((record, i) => (
        <details key={record.id} open={i === 0}>
          <summary>
            lab-{record.id} · {routes[record.route].title} · {record.result}
          </summary>
          <pre>{logs(record)}</pre>
        </details>
      ))}
      <details>
        <summary>How do logs differ from traces?</summary>
        <p>
          <Terms text="A log records an event. Metrics summarise many requests. A trace groups the stages of one request. An OpenTelemetry span could represent one call, with a start time, duration and parent link. The learning timeline uses its own events." />
        </p>
      </details>
    </section>
  );
}

export function OpsLab() {
  const [state, dispatch] = useReducer(operate, initial);
  const { alive, ready, reason } = probes(state);
  const running = state.phase === 'running';
  const latest = state.recent[0];
  return (
    <section className="ops-lab">
      <h1>Operations lab</h1>
      <p>
        Browser simulation · No Docker or setup needed. Try a network change, break a fictional
        catalogue and practise a safe shutdown. Everything here stays in this exercise.
      </p>
      <Network
        route={state.route}
        select={(route) => dispatch({ type: 'route', route })}
        locked={!!state.pending || !running}
      />
      <div className="ops-grid">
        <section className="ops-card">
          <h2>2. Keep a service running</h2>
          <p>
            <Terms text="Send a module query. Then predict what will happen to the HTTP status when the catalogue fails mid-request." />
          </p>
          <div className="ops-actions">
            <button className="primary" onClick={() => dispatch({ type: 'run' })}>
              <Play aria-hidden="true" />
              Run request
            </button>
            <button onClick={() => dispatch({ type: 'reset' })}>
              <RotateCcw aria-hidden="true" />
              Reset stack
            </button>
          </div>
          {latest && (
            <small className="ops-mobile" aria-hidden="true">
              Latest · lab-{latest.id} · HTTP {latest.events.at(-1)!.status} · {latest.result}. See
              the monitor below for details.
            </small>
          )}
          <dl className="ops-probes">
            <div>
              <dt>BFF health</dt>
              <dd className={alive ? 'ops-ok' : 'ops-warn'}>{alive ? '200 · Alive' : 'Offline'}</dd>
            </div>
            <div>
              <dt>BFF readiness</dt>
              <dd className={ready ? 'ops-ok' : 'ops-warn'}>
                {ready ? '200 · Ready' : alive ? '503 · Unready' : 'Offline'}
              </dd>
            </div>
            <div>
              <dt>Catalogue</dt>
              <dd className={state.catalogueDown ? 'ops-warn' : 'ops-ok'}>
                {state.catalogueDown ? 'Unavailable' : 'Available'}
              </dd>
            </div>
          </dl>
          <div role="status">
            <strong>
              {state.phase === 'draining' ? 'Draining' : running ? 'Running' : 'Stopped'} ·{' '}
              {state.pending ? 'lab-' + state.pending.id + ' on hold' : 'No work on hold'}
            </strong>
            <p>{reason}</p>
          </div>
          <h3>Outage drill</h3>
          <p>
            Fail one lookup in Gateway mode. Run again and compare the last two logs. Switch to Stub
            while the catalogue is down and retry.
          </p>
          <div className="ops-actions">
            <button
              disabled={!ready || !!state.pending || state.catalogueDown}
              onClick={() => dispatch({ type: 'outage' })}
            >
              Run with outage
            </button>
            <button disabled={!state.catalogueDown} onClick={() => dispatch({ type: 'recover' })}>
              Restore catalogue
            </button>
          </div>
          <h3>Shutdown drill</h3>
          <p>
            Hold one request, begin shutdown, then run another request. Which should finish? Release
            the held request and restart the BFF. Route changes pause during this drill.
          </p>
          <div className="ops-actions">
            <button disabled={!ready || !!state.pending} onClick={() => dispatch({ type: 'hold' })}>
              Hold request
            </button>
            <button disabled={!running} onClick={() => dispatch({ type: 'stop' })}>
              Begin shutdown
            </button>
            <button disabled={!state.pending} onClick={() => dispatch({ type: 'release' })}>
              Release request
            </button>
            <button disabled={alive} onClick={() => dispatch({ type: 'start' })}>
              Restart BFF
            </button>
          </div>
        </section>
        <Evidence state={state} />
      </div>
      <ReleaseReview />
    </section>
  );
}
