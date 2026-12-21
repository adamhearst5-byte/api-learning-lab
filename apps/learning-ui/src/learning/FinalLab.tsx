import { LabLink, search } from '../links';
import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCopy,
  FlaskConical,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { Terms } from './Terms';
import {
  blankPlan,
  contract,
  examples,
  fields,
  rehearse,
  sample,
  type Plan,
  type Scenario,
} from './final/progressCases';
import {
  assess,
  faults,
  incidents,
  outcomes,
  replay,
  type Fault,
  type Submission,
} from './final/incidents';
import './final.css';

export function FinalLab() {
  const [exam, setExam] = useState(
    () => new URLSearchParams(search()).get('step') === 'assessment',
  );
  return (
    <section className="final-lab">
      <h1>Capstone &amp; final assessment</h1>
      <p>
        Work independently with fictional data. Both exercises run entirely in this page. Leaving it
        clears your work.
      </p>
      <div className="fin-tabs">
        <button aria-pressed={!exam} onClick={() => setExam(false)}>
          <FlaskConical />
          17 · Study Progress
        </button>
        <button aria-pressed={exam} onClick={() => setExam(true)}>
          <ShieldCheck />
          18 · Final assessment
        </button>
      </div>
      <div hidden={exam}>
        <Capstone next={() => setExam(true)} />
      </div>
      <div hidden={!exam}>
        <Assessment />
      </div>
    </section>
  );
}

function Capstone({ next }: { next: () => void }) {
  const [plan, edit] = useState(blankPlan);
  const [selected, choose] = useState<Scenario>(examples[0]);
  const [tested, test] = useState(false);
  function change(update: Partial<Plan>) {
    edit({ ...plan, ...update });
    test(false);
  }
  const results = tested ? examples.map((example) => rehearse(plan, example)) : [];
  const passed = results.filter((r) => r.passed).length;
  const result = results.find((r) => r.name === selected.name);
  return (
    <>
      <p>
        <Terms text="Your brief is to show module progress for assigned learners. Rehearse the BFF decisions below. The starter still exposes Study Progress through REST only. The exercise uses the same fixtures and schema as that service." />
      </p>
      <div className="fin-grid">
        <section className="fin-card">
          <h2>1. Inspect the contract</h2>
          <p>
            <Terms text="The adviser needs portal.read. The BFF must check the assignment and use a separate application grant. Use the route template exactly as printed." />
          </p>
          <pre>
            {'GET ' +
              contract.path +
              '\nAudience   ' +
              contract.audience +
              '\nRead scope ' +
              contract.scope}
          </pre>
          <label>
            Inspect example
            <select
              value={selected.name}
              onChange={(e) => choose(examples.find((item) => item.name === e.target.value)!)}
            >
              {examples.map((example) => (
                <option key={example.name}>{example.name}</option>
              ))}
            </select>
          </label>
          <p>
            <code>{selected.id}</code> ·{' '}
            {selected.name === 'Unassigned reader' ? 'Read-only adviser' : 'Example adviser'}
          </p>
          {selected.name === 'Unassigned reader' ? (
            <p>
              The reader has read permission but this record sits outside their caseload. No service
              data should be requested.
            </p>
          ) : (
            <details open>
              <summary>Synthetic REST body</summary>
              <pre tabIndex={0}>{JSON.stringify(sample(selected), null, 2)}</pre>
            </details>
          )}
          <p>
            <Terms text="Each percentage must be an integer from 0 to 100. Submitted assessments cannot exceed the total. A null activity date is valid. A matching shape alone cannot confirm the learner ID." />
          </p>
        </section>
        <section className="fin-card">
          <h2>2. Build your adapter</h2>
          <p>
            <Terms text="An adapter translates the REST reply for the portal. Enter the route without GET. Match each portal field to a property in the REST body." />
          </p>
          {(
            [
              ['path', 'Route template'],
              ['audience', 'Application audience'],
              ['scope', 'Application scope'],
            ] as const
          ).map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                spellCheck={false}
                autoComplete="off"
                maxLength={70}
                value={plan[key]}
                onChange={(e) => change({ [key]: e.target.value })}
              />
            </label>
          ))}
          {(['moduleId', 'percentComplete', 'lastActivityAt'] as const).map((key) => (
            <label key={key}>
              {key}
              <select value={plan[key]} onChange={(e) => change({ [key]: e.target.value })}>
                <option value="">Choose a source field</option>
                {fields.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
          ))}
          <fieldset>
            <legend>Choose your safeguards</legend>
            {(
              [
                ['assignment', 'Require an assignment before dispatch'],
                ['validate', 'Check the response against the schema'],
                ['owner', 'Compare the requested and returned IDs'],
              ] as const
            ).map(([key, label]) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={plan[key]}
                  onChange={(e) => change({ [key]: e.target.checked })}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <div className="fin-actions">
            <button
              className="primary"
              onClick={() => {
                test(true);
                choose(examples.find((ex) => !rehearse(plan, ex).passed) ?? examples[0]);
              }}
            >
              Run six checks
            </button>
            <button
              onClick={() => {
                edit(blankPlan);
                test(false);
                choose(examples[0]);
              }}
            >
              <RotateCcw />
              Reset plan
            </button>
          </div>
        </section>
      </div>
      {result && (
        <section className="fin-card fin-results">
          <h2 role="status">{passed} of 6 checks passed</h2>
          <p>
            Select a check to inspect the simulated result. If any checks fail, revise your adapter
            and run again.
          </p>
          <div className="fin-checks">
            {results.map((r, index) => (
              <button
                key={r.name}
                aria-pressed={r === result}
                onClick={() => choose(examples[index]!)}
              >
                <strong>{r.name}</strong>
                <span className={r.passed ? 'fin-ok' : 'fin-bad'}>
                  {r.passed ? 'Passed' : 'Review'}
                </span>
              </button>
            ))}
          </div>
          <h3>{result.name}</h3>
          <p>
            Expected {result.expected} · Observed {result.actual} · REST reads {result.reads}
          </p>
          <p>
            <Terms text={result.message} />
          </p>
          {result.preview !== undefined && (
            <details>
              <summary>Inspect mapped rows</summary>
              <pre>{JSON.stringify(result.preview, null, 2)}</pre>
            </details>
          )}
          {passed === 6 && (
            <>
              <p>
                The simulation passed. Next, implement the real integration on your own branch or
                practise diagnosing a separate incident.
              </p>
              <button className="primary" onClick={next}>
                Start final assessment <ArrowRight />
              </button>
            </>
          )}
        </section>
      )}
    </>
  );
}

function Assessment() {
  // Shuffle once per visit, then deal without replacement.
  const [order] = useState(() => {
    const deck = faults.slice();
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j]!, deck[i]!];
    }
    return deck;
  });
  const [index, setIndex] = useState(0);
  const [misses, setMisses] = useState<Fault[]>([]);
  const current = order[index];
  return current ? (
    <Incident
      key={current}
      fault={current}
      number={index + 1}
      markMiss={() => setMisses((list) => (list.includes(current) ? list : [...list, current]))}
      next={() => setIndex(index + 1)}
    />
  ) : (
    <section className="fin-card">
      <h2>
        <CheckCircle2 />
        Four incidents resolved
      </h2>
      <p>
        You passed {order.length - misses.length} of 4 on the first submission. Your explanations
        are for self-review and do not affect this score.
      </p>
      <h3>Your revision plan</h3>
      {misses.length ? (
        <ol>
          {misses.map((f) => (
            <li key={f}>
              <LabLink href={incidents[f].review}>{incidents[f].task}</LabLink>
            </li>
          ))}
        </ol>
      ) : (
        <p>
          <LabLink href="/learn/tests">Open the API test bench</LabLink> and write a negative test
          from memory. Explain why a test can pass when the API returns an error.
        </p>
      )}
      <p>
        Tomorrow, repeat the trickiest test without notes. In three days, explain the first faulty
        decision and the proof of recovery to a teammate.
      </p>
      <button
        onClick={() => {
          setIndex(0);
          setMisses([]);
        }}
      >
        <RotateCcw />
        Retry the same cases
      </button>
    </section>
  );
}

function Incident({
  fault,
  number,
  markMiss,
  next,
}: {
  fault: Fault;
  number: number;
  markMiss: () => void;
  next: () => void;
}) {
  const scenario = incidents[fault];
  const incident = replay(fault, fault);
  const [summary, describe] = useState('');
  const [answer, update] = useState<Partial<Submission>>({});
  const [report, show] = useState<ReturnType<typeof assess>>();
  const [copy, setCopy] = useState('Copy redacted trace');
  const evidence =
    'Practice incident ' +
    number +
    ' · simulated · names and record IDs omitted\n' +
    incident.trace;
  async function copyTrace() {
    try {
      await navigator.clipboard.writeText(evidence);
      setCopy('Trace copied');
    } catch {
      setCopy('Select the trace above to copy it manually');
    }
  }
  function select(
    key: keyof Submission,
    label: string,
    choices: readonly string[],
    labels: Partial<Record<string, string>> = {},
  ) {
    return (
      <label>
        {label}
        <select
          disabled={!!report}
          value={answer[key] ?? ''}
          onChange={(e) => update({ ...answer, [key]: e.target.value })}
        >
          <option value="">Choose…</option>
          {choices.map((value) => (
            <option value={value} key={value}>
              {labels[value] ?? value}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const { stage, patch, fixture, outcome, reads } = answer;
  const submission =
    stage && patch && fixture && outcome && reads && summary.trim()
      ? { stage, patch, fixture, outcome, reads }
      : undefined;
  return (
    <>
      <div className="fin-grid">
        <section className="fin-card">
          <h2>Incident {number} of 4 · Module card</h2>
          <p>{scenario.ticket}</p>
          <h3>Redacted trace</h3>
          <pre tabIndex={0}>{evidence}</pre>
          <button onClick={() => void copyTrace()}>
            <ClipboardCopy />
            {copy}
          </button>
          <p>
            The left column shows stage numbers. Identify the earliest wrong decision made by the
            BFF or browser. Keep the service’s reply unchanged. The first submission counts towards
            your score.
          </p>
        </section>
        <section className="fin-card">
          <h2>Diagnose and prove a fix</h2>
          {select('stage', 'First faulty consumer stage', [
            '04',
            '07',
            '09',
            '13',
            '15',
            '17',
            '18',
            '19',
            '22',
          ])}
          <label>
            Explain your evidence in one sentence
            <textarea
              rows={3}
              disabled={!!report}
              value={summary}
              maxLength={360}
              onChange={(e) => describe(e.target.value)}
            />
          </label>
          <small>
            For your own review. This note stays in memory and is excluded from the copied trace.
          </small>
          {select(
            'patch',
            'Minimal change',
            faults,
            Object.fromEntries(faults.map((f) => [f, incidents[f].patch])),
          )}
          <h3>Build a regression test</h3>
          <p>
            Choose a test input and the behaviour you expect. Your test must fail on the broken
            version and pass with your change.
          </p>
          {select(
            'fixture',
            'Test fixture',
            faults,
            Object.fromEntries(faults.map((f) => [f, incidents[f].fixture])),
          )}
          {select('outcome', 'Expected result', outcomes)}
          {select('reads', 'Expected REST reads', ['0', '1', '2'])}
          <div className="fin-actions">
            <button
              className="primary"
              disabled={!submission || !!report}
              onClick={() => {
                if (!submission) return;
                const result = assess(fault, submission);
                if (!result.passed) markMiss();
                show(result);
              }}
            >
              Run regression test
            </button>
          </div>
        </section>
      </div>
      {report && (
        <section className="fin-card fin-results">
          <h2 role="status">{report.passed ? 'Regression proved' : 'Review your evidence'}</h2>
          <p>
            First decision {report.diagnosis ? 'correct' : 'needs review'} · Full suite{' '}
            {report.suite} of 4 passed
          </p>
          <div className="fin-grid">
            {(
              [
                ['Before', report.before, report.failingBefore],
                ['After', report.after, !report.passingAfter],
              ] as const
            ).map(([label, run, failed]) => (
              <div key={label}>
                <strong>
                  {label} · {failed ? 'Test failed' : 'Test passed'}
                </strong>
                <p>
                  {run.outcome} · REST reads {run.reads}
                </p>
                <details>
                  <summary>Inspect test trace</summary>
                  <pre>{run.trace}</pre>
                </details>
              </div>
            ))}
          </div>
          <p>
            Your test must fail before the change and pass afterwards. The other cases must still
            pass.
          </p>
          <h3>Compare your explanation</h3>
          <blockquote>{summary}</blockquote>
          <p>
            <Terms text={scenario.reason} />
          </p>
          <p>
            Check your sentence names the faulty stage, the observed evidence and its effect on the
            screen.
          </p>
          {report.passed ? (
            <button className="primary" onClick={next}>
              {number === faults.length ? 'See revision plan' : 'Next incident'}
              <ArrowRight />
            </button>
          ) : (
            <>
              <p>Revision task · {scenario.task}</p>
              <button onClick={() => show(undefined)}>Revise submission</button>
            </>
          )}
        </section>
      )}
    </>
  );
}
