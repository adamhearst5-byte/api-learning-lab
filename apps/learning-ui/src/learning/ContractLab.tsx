import { Terms } from './Terms';
import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, CircleX, CodeXml, FlaskConical, Play, RotateCcw } from 'lucide-react';
import { sessionHeaders, type Role } from '../client';
import './contract.css';

const query = `query ReadModules($id: ID!) {
  studyModules(learnerId: $id) {
    title
    credits
  }
}`;
interface TestCase {
  id: string;
  title: string;
  role: Role;
}
const cases: Record<string, TestCase> = {
  normal: { id: 'learner-001', title: 'Enrolled learner', role: 'adviser' },
  empty: { id: 'learner-003', title: 'No enrolments', role: 'adviser' },
  missing: { id: 'learner-999', title: 'Missing learner', role: 'adviser' },
  unassigned: { id: 'learner-002', title: 'Unassigned learner', role: 'reader' },
};
const checks = [
  { name: 'HTTP status', values: ['200', '400', '401', '403', '404', '500'] },
  {
    name: 'GraphQL code',
    values: ['none', 'BAD_USER_INPUT', 'FORBIDDEN', 'NOT_FOUND', 'UNAUTHENTICATED'],
  },
  { name: 'Result shape', values: ['list', 'empty', 'null', 'absent'] },
];
const labels: Record<string, string> = {
  none: 'No errors',
  list: 'Non-empty array',
  empty: 'Empty array',
  null: 'null',
  absent: 'Field absent',
};
interface Observation {
  values: string[];
  explanation: string;
  elapsed: number;
}
function observe(status: number, body: unknown, elapsed: number): Observation {
  if (!body || typeof body !== 'object' || !('data' in body || 'errors' in body)) throw new Error();
  const { data, errors } = body as {
    data?: { studyModules?: unknown };
    errors?: { extensions?: { code?: string } }[];
  };
  if (errors !== undefined && !Array.isArray(errors)) throw new Error();
  const code = errors?.length
    ? errors.map((e) => e.extensions?.code ?? 'Unknown').join(', ')
    : 'none';
  const items = data?.studyModules;
  const shape = resultShape(items);
  return {
    values: [String(status), code, shape],
    explanation: explain(status, code, shape),
    elapsed,
  };
}

function resultShape(items: unknown) {
  if (Array.isArray(items)) return items.length ? 'list' : 'empty';
  if (items === null) return 'null';
  if (items === undefined) return 'absent';
  return 'Unexpected value';
}

function explain(status: number, code: string, shape: string) {
  if (status !== 200)
    return 'Check the HTTP rejection before looking for data. Was this request accepted for execution?';
  if (code === 'NOT_FOUND')
    return 'GraphQL processed the request. The catalogue could not find that learner, so studyModules is null and the error explains why.';
  if (code === 'FORBIDDEN')
    return 'The reader can read assigned learners. This record falls outside that assignment, so the field is null.';
  if (code !== 'none')
    return 'An HTTP response arrived with a GraphQL error. Check the operation and the supplied ID.';
  if (shape === 'empty')
    return 'This learner exists and has no modules. An empty array is a valid answer and needs no error.';
  if (shape === 'list')
    return 'The API returned one or more modules. Checking the array shape allows the exact number of modules to change.';
  return 'An HTTP success can still return unexpected data. Check which field the operation selected.';
}

function example([status, code, shape]: string[]) {
  const condition =
    shape === 'list'
      ? 'Array.isArray(items) && items.length > 0'
      : shape === 'empty'
        ? 'Array.isArray(items) && items.length === 0'
        : shape === 'null'
          ? 'items === null'
          : 'items === undefined';
  return `import assert from 'node:assert/strict';

// Pass the fetch response from your test fixture.
async function checkModules(response) {
  assert.equal(response.status, ${status});
  const body = await response.json();
  const errors = body.errors ?? [];
  const codes = errors.map(e => e.extensions?.code);
  assert.deepEqual(codes, ${code === 'none' ? '[]' : JSON.stringify([code])});
  const items = body.data?.studyModules;
  assert.ok(${condition});
}`;
}

export function ContractLab() {
  const [key, choose] = useState('normal');
  const scenario = cases[key]!;
  const [expected, setExpected] = useState(checks.map((check) => check.values[0]!));
  const [result, show] = useState<Observation>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  function clear() {
    show(undefined);
    setError('');
  }
  async function run() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    const start = performance.now();
    clear();
    setBusy(true);
    try {
      const response = await fetch('/graphql', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          ...sessionHeaders(scenario.role),
          'content-type': 'application/json',
          'x-channel': 'LEARNING_PORTAL',
          'x-correlation-id': crypto.randomUUID(),
        },
        body: JSON.stringify({ query, variables: { id: scenario.id } }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
      });
      const body: unknown = await response.json();
      if (!controller.signal.aborted)
        show(observe(response.status, body, Math.round(performance.now() - start)));
    } catch {
      if (!controller.signal.aborted)
        setError(
          'No usable GraphQL response. Check the local server and run the test again. No checks were scored.',
        );
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  const count = result?.values.filter((value, i) => value === expected[i]).length;
  return (
    <section className="contract-lab">
      <h1>API test bench</h1>
      <p>
        Write a test by predicting three parts of a real response. Each prediction becomes an
        assertion that the lab checks for you.
      </p>
      <div className="ct-grid">
        <section className="ct-input">
          <h2>1. Choose a case</h2>
          <label>
            Test case
            <select
              value={key}
              onChange={(e) => {
                choose(e.target.value);
                clear();
              }}
              disabled={busy}
            >
              {Object.entries(cases).map(([id, s]) => (
                <option key={id} value={id}>
                  {s.title}
                </option>
              ))}
            </select>
          </label>
          <div className="ct-role">
            <span>{scenario.role === 'reader' ? 'Read-only adviser' : 'Example adviser'}</span>
            <code>{scenario.id}</code>
          </div>
          <div className="ct-source">
            <strong>POST</strong> /graphql<pre>{query}</pre>
            <small>Variables</small>
            <code>{JSON.stringify({ id: scenario.id })}</code>
          </div>
        </section>
        <section className="ct-checks">
          <h2>2. Predict the response</h2>
          <p>
            Set your expectations, then run the request. A test can pass even when you expect an
            error.
          </p>
          <div className="ct-row ct-head" aria-hidden="true">
            <span>Check</span>
            <span>Expected</span>
            <span>Actual</span>
          </div>
          {checks.map((check, i) => {
            const actual = result?.values[i];
            const match = actual === expected[i];
            return (
              <div className="ct-row" key={check.name}>
                <label htmlFor={'ct-' + i}>{check.name}</label>
                <select
                  id={'ct-' + i}
                  value={expected[i]}
                  disabled={busy}
                  onChange={(e) => {
                    setExpected(expected.map((v, j) => (i === j ? e.target.value : v)));
                    clear();
                  }}
                >
                  {check.values.map((v) => (
                    <option value={v} key={v}>
                      {labels[v] ?? v}
                    </option>
                  ))}
                </select>
                {actual ? (
                  <div className={match ? 'ct-pass' : 'ct-miss'}>
                    {match ? <CheckCircle2 aria-label="Pass" /> : <CircleX aria-label="Mismatch" />}
                    {labels[actual] ?? actual}
                  </div>
                ) : (
                  <span>—</span>
                )}
              </div>
            );
          })}
          <div className="ct-actions">
            <button disabled={busy} className="primary" onClick={() => void run()}>
              <Play />
              {busy ? 'Testing…' : 'Run test'}
            </button>
            <button
              disabled={busy}
              onClick={() => {
                clear();
                setExpected(checks.map((c) => c.values[0]!));
              }}
            >
              <RotateCcw />
              Reset predictions
            </button>
          </div>
          <div role="status" className="ct-feedback">
            {result ? (
              <>
                <strong>
                  {count} of 3 passed · {result.elapsed} ms
                </strong>
                <p>
                  <Terms text={result.explanation} />
                </p>
                {count !== 3 && <small>Adjust the mismatched predictions and try again.</small>}
              </>
            ) : error ? (
              <span role="alert">{error}</span>
            ) : (
              <>
                <FlaskConical />
                {busy ? 'Calling the local API…' : 'Run your test to compare the results.'}
              </>
            )}
          </div>
        </section>
      </div>
      <details className="ct-example">
        <summary>
          <CodeXml />
          See your assertions in JavaScript
        </summary>
        <p>
          This Node.js example follows the predictions above. Call the helper with a fresh fetch
          response from your test.
        </p>
        <pre>{example(expected)}</pre>
      </details>
    </section>
  );
}
