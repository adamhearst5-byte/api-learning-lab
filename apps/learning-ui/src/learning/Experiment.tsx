import { Terms } from './Terms';
import { useEffect, useRef, useState } from 'react';
import { GraphQLError, Kind, parse, type ExecutionResult } from 'graphql';
import { ArrowDownToLine, CheckCircle2, Play, RotateCcw } from 'lucide-react';
import { portalClient, type Activity, type Role } from '../client';
import { ExperimentTrace } from './ExperimentTrace';
import './experiment.css';

const profile = `query ReadProfile($id: ID!) {
  learnerProfile(learnerId: $id) {
    displayName
  }
}`;
const programme = `query ReadProgramme($id: ID!) {
  learnerProfile(learnerId: $id) {
    displayName
    programme
  }
}`;
const overview = `query LearnerOverview($id: ID!) {
  learnerProfile(learnerId: $id) { displayName }
  studyModules(learnerId: $id) { title }
  supportRequests(learnerId: $id) { status }
}`;
const modules = `query ReadModules($id: ID!) {
  studyModules(learnerId: $id) {
    title
    credits
  }
}`;
const write = `mutation CreateRequest($id: ID!) {
  createSupportRequest(
    input: {
      learnerId: $id
      category: "technical"
      summary: "Practice upload"
      details: "A fictional example"
    }
    idempotencyKey: "lesson-write-001"
  ) { requestId status }
}`;

type Data = {
  learnerProfile?: { displayName: string; programme?: string } | null;
  studyModules?: unknown[] | null;
  supportRequests?: unknown[] | null;
  createSupportRequest?: { requestId: string };
};
type Reply = ExecutionResult<Data>;
type Sample = {
  label: string;
  query: string;
  id: string;
  role: Role;
  matches: (data: Data) => boolean;
  code?: string;
  explanation: string;
};
const basic: Sample = {
  label: 'Name only',
  query: profile,
  id: 'learner-001',
  role: 'adviser',
  matches: (d) =>
    typeof d.learnerProfile?.displayName === 'string' && !('programme' in d.learnerProfile),
  explanation:
    'The server returned the name inside data. Apollo also asks for __typename to identify the type of each object.',
};
const expanded: Sample = {
  ...basic,
  label: 'Add programme',
  query: programme,
  matches: (d) =>
    typeof d.learnerProfile?.programme === 'string' &&
    typeof d.learnerProfile.displayName === 'string',
  explanation:
    'You selected an extra field and the response now includes programme. The URL and learner stayed the same.',
};
const all: Sample = {
  ...basic,
  label: 'Three services',
  query: overview,
  matches: (d) =>
    !!d.learnerProfile && Array.isArray(d.studyModules) && Array.isArray(d.supportRequests),
  explanation:
    'One GraphQL operation requested three root fields. Open stage 15 in the trace and match each field to its REST service.',
};
const empty: Sample = {
  ...basic,
  label: 'Empty list',
  query: modules,
  id: 'learner-003',
  matches: (d) => Array.isArray(d.studyModules) && d.studyModules.length === 0,
  explanation:
    'The learner exists. The empty array means the catalogue found no modules for this learner.',
};
const absent: Sample = {
  ...empty,
  label: 'Missing record',
  id: 'learner-999',
  code: 'NOT_FOUND',
  matches: (d) => d.studyModules === null,
  explanation:
    'HTTP 200 means GraphQL processed the operation. The field is null and NOT_FOUND explains why. Look for the REST status at stage 15.',
};
const allowed: Sample = {
  ...basic,
  label: 'Adviser',
  id: 'learner-002',
  explanation:
    'The adviser has read permission and this learner is assigned to them. Stage 9 shows both checks.',
};
const denied: Sample = {
  ...allowed,
  label: 'Read-only adviser',
  role: 'reader',
  code: 'FORBIDDEN',
  matches: (d) => d.learnerProfile === null,
  explanation:
    'The reader can read assigned records. Stage 9 shows the assignment check failed, so no REST request was needed.',
};
const create: Sample = {
  ...basic,
  label: 'Create request',
  query: write,
  matches: (d) => !!d.createSupportRequest?.requestId,
  explanation:
    'Find requestId under createSupportRequest. Run the same mutation again with the same key and compare the IDs.',
};

const lessons: Record<string, { samples: Sample[]; prompt: string }> = {
  http: {
    samples: [basic],
    prompt: 'Send this query to the lab API. Find the HTTP status and the name in the response.',
  },
  graphql: {
    samples: [basic, expanded],
    prompt: 'Run both selections. Predict which property will appear when you add programme.',
  },
  trace: {
    samples: [all],
    prompt: 'Run the overview. Use the trace to follow a single browser request to three services.',
  },
  errors: {
    samples: [empty, absent],
    prompt: 'Run both lookups. Compare the HTTP status, the value of studyModules and any errors.',
  },
  permissions: {
    samples: [allowed, denied],
    prompt: 'Run the same query with each demo role. Which check changes at stage 9?',
  },
  writes: {
    samples: [create],
    prompt:
      'Run twice. This writes one fictional case to the sandbox and reuses the same key on every repeat. Reload the standalone file or restart the Node lab to clear it.',
  },
};
const examples = [basic, expanded, all, empty, absent, denied];
const pretty = (value: unknown) => JSON.stringify(value, null, 2);
const variablesFor = (sample: Sample) => pretty({ id: sample.id });

interface Run {
  entry: Activity;
  reply: Reply;
  role: Role;
  sent: string;
}
function expected(sample: Sample, run: Run) {
  const { data, errors } = run.reply;
  return (
    run.entry.status === 200 &&
    !!data &&
    sample.matches(data) &&
    (sample.code
      ? errors?.length === 1 && errors[0]?.extensions?.code === sample.code
      : !errors?.length)
  );
}

function prepare(query: string, raw: string, allowWrite: boolean) {
  const doc = parse(query, { maxTokens: 500 });
  const [first] = doc.definitions;
  if (
    doc.definitions.length !== 1 ||
    first?.kind !== Kind.OPERATION_DEFINITION ||
    first.operation !== (allowWrite ? 'mutation' : 'query')
  ) {
    throw new Error('Use one read-only query. Try the safe write lesson for mutations.');
  }
  let variables;
  try {
    variables = JSON.parse(raw.trim() || '{}');
  } catch {
    throw new Error('Check the JSON variables. Put keys and text in double quotes.');
  }
  if (!variables || typeof variables !== 'object' || Array.isArray(variables))
    throw new Error('Variables must be a JSON object.');
  return { doc, variables, operation: first.operation };
}

// The editor and the sandbox share the Apollo transport. Requests here use
// their own client so exercises can never populate the sandbox cache.
async function execute(
  input: ReturnType<typeof prepare>,
  role: Role,
  signal: AbortSignal,
): Promise<Run> {
  let entry: Activity | undefined;
  let payload: Promise<Reply | undefined> | undefined;
  let sent = '';
  const client = portalClient(
    role,
    async (url, init) => {
      const res = await fetch(url, { ...init, signal });
      if (typeof init?.body === 'string') sent = pretty(JSON.parse(init.body));
      payload = res
        .clone()
        .json()
        .catch(() => undefined);
      return res;
    },
    (event) => {
      entry = event;
    },
  );
  try {
    const options = {
      variables: input.variables,
      fetchPolicy: 'no-cache',
      errorPolicy: 'all',
    } as const;
    if (input.operation === 'mutation') {
      await client.mutate({ ...options, mutation: input.doc });
    } else {
      await client.query({ ...options, query: input.doc });
    }
  } finally {
    client.stop();
  }
  const reply = await payload;
  if (!entry || !reply || typeof reply !== 'object') throw new Error();
  return { entry, reply, role, sent };
}

export function Experiment({ lessonId, onSuccess }: { lessonId?: string; onSuccess?: () => void }) {
  const lesson = lessonId ? lessons[lessonId] : undefined;
  const samples = lesson?.samples ?? examples;
  const [index, select] = useState(0);
  const sample = samples[index] ?? basic;
  const [query, edit] = useState(sample.query);
  const [variables, setVariables] = useState(variablesFor(sample));
  const [role, setRole] = useState<Role>(sample.role);
  const [runs, setRuns] = useState<Record<number, Run>>({});
  const [original, remember] = useState('');
  const [done, finish] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const run = runs[index];
  const writing = lessonId === 'writes';
  function change(i: number) {
    const next = samples[i]!;
    select(i);
    edit(next.query);
    setVariables(variablesFor(next));
    setRole(next.role);
    setError('');
    if (!lesson) setRuns({});
  }
  function clearOutput() {
    setError('');
    setRuns({});
  }
  async function send() {
    if (active.current) return;
    setError('');
    let input;
    try {
      input = prepare(query, variables, writing);
    } catch (e) {
      setError(
        e instanceof GraphQLError
          ? 'Check the query near line ' + (e.locations?.[0]?.line ?? 1) + '. ' + e.message
          : e instanceof Error
            ? e.message
            : 'Check the request.',
      );
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    try {
      const result = await execute(input, role, controller.signal);
      if (controller.signal.aborted) return;
      const next = { ...runs, [index]: result };
      setRuns(next);
      if (lesson && !done && expected(sample, result)) {
        if (writing && !original) {
          remember(result.reply.data!.createSupportRequest!.requestId);
          return;
        }
        const complete = writing
          ? original === result.reply.data?.createSupportRequest?.requestId
          : samples.every((s, i) => !!next[i] && expected(s, next[i]));
        if (complete) {
          finish(true);
          onSuccess?.();
        }
      }
    } catch {
      if (!controller.signal.aborted) setError('No usable response. Reload the lab and try again.');
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  const match = run && expected(sample, run);
  const differentCase =
    writing && original && original !== run?.reply.data?.createSupportRequest?.requestId;
  const observed = samples.filter((s, i) => runs[i] && expected(s, runs[i]!)).length;
  const progress = done
    ? 'Experiment complete'
    : writing && original
      ? '1 of 2 runs'
      : samples.length > 1
        ? observed + ' of 2 runs'
        : '';
  const message =
    lesson &&
    run &&
    (!match
      ? 'Unexpected result. Compare the response with the instructions, then try again.'
      : differentCase
        ? 'The case ID changed. Check whether the lab was reset. Reload the lesson and try both runs again.'
        : writing && done
          ? 'The same requestId came back. The service recognised the repeated key and returned the original result.'
          : sample.explanation);
  return (
    <section className="ex-tool" aria-label={lesson ? 'Guided experiment' : 'GraphQL playground'}>
      <div className="ex-bar">
        <div className="ex-endpoint">
          <b>POST</b>
          <code>/graphql</code>
        </div>
        {lesson ? (
          <small>{role === 'adviser' ? 'Example adviser' : 'Read-only adviser'}</small>
        ) : (
          <>
            <select
              aria-label="Sample query"
              value={index}
              onChange={(e) => change(+e.target.value)}
              disabled={busy}
            >
              {examples.map((s, i) => (
                <option key={i} value={i}>
                  {s === denied ? 'Unassigned learner' : s.label}
                </option>
              ))}
            </select>
            <label className="ex-role">
              Demo role
              <select
                aria-label="Demo role"
                value={role}
                disabled={busy}
                onChange={(e) => {
                  setRole(e.target.value as Role);
                  clearOutput();
                }}
              >
                <option value="adviser">Example adviser</option>
                <option value="reader">Read-only adviser</option>
              </select>
            </label>
            <button disabled={busy} onClick={() => change(index)}>
              <RotateCcw />
              Reset sample
            </button>
          </>
        )}
      </div>
      <p className="ex-hint">
        <Terms
          text={
            lesson?.prompt ??
            'Edit the query and JSON variables, then send one read-only request. Use fictional data only. Try learner-003 or learner-999.'
          }
        />
      </p>
      {lesson && samples.length > 1 && (
        <div className="ex-switch">
          {samples.map((s, i) => {
            const prior = runs[i];
            return (
              <button
                disabled={busy}
                key={s.label}
                onClick={() => change(i)}
                aria-pressed={index === i}
              >
                {prior && expected(s, prior) && <CheckCircle2 aria-label="Observed" />}
                {s.label}
              </button>
            );
          })}
        </div>
      )}
      <div className="ex-panes">
        <div className="ex-request">
          <div className="ex-caption">{writing ? 'Mutation' : 'Query'}</div>
          {lesson ? (
            <pre>{query}</pre>
          ) : (
            <textarea
              aria-label="GraphQL query"
              readOnly={busy}
              spellCheck={false}
              rows={10}
              maxLength={8000}
              value={query}
              onChange={(e) => {
                edit(e.target.value);
                clearOutput();
              }}
            />
          )}
          <div className="ex-caption">Variables</div>
          {lesson ? (
            <pre>{variables}</pre>
          ) : (
            <textarea
              aria-label="JSON variables"
              readOnly={busy}
              rows={4}
              spellCheck={false}
              maxLength={4000}
              value={variables}
              onChange={(e) => {
                setVariables(e.target.value);
                clearOutput();
              }}
            />
          )}
          <div className="ex-action">
            <button className="primary" disabled={busy} onClick={() => void send()}>
              <Play />
              {busy ? 'Running…' : 'Run request'}
            </button>
            {lesson && progress && <small>{progress}</small>}
          </div>
        </div>
        <div className="ex-response">
          <div className="ex-caption">
            Response
            {run && !busy && !error && (
              <span>
                HTTP {run.entry.status} · {run.entry.duration} ms
              </span>
            )}
          </div>
          {error ? (
            <p role="alert">{error}</p>
          ) : busy ? (
            <p role="status">Waiting for the API…</p>
          ) : run ? (
            <>
              <pre tabIndex={0} aria-label="Response JSON">
                {pretty(run.reply)}
              </pre>
              <div className="ex-result">
                <ExperimentTrace key={run.entry.id} entry={run.entry} role={run.role} />
                <details>
                  <summary>Sent JSON body</summary>
                  <pre>{run.sent}</pre>
                </details>
              </div>
            </>
          ) : (
            <div className="ex-wait">
              <ArrowDownToLine />
              Run the request to see the response.
            </div>
          )}
        </div>
      </div>
      {message && !busy && !error && (
        <p role="status" className="ex-note">
          {match && !differentCase && <CheckCircle2 />}
          <span>
            <Terms text={message} />
            {writing && original && (
              <>
                {' '}
                First ID <code>{original}</code>.
              </>
            )}
          </span>
        </p>
      )}
    </section>
  );
}
