import { useRef, useState } from 'react';
import { ArrowRight, FlaskConical, ListChecks, Play } from 'lucide-react';
import { LabLink } from '../links';
import { Terms } from './Terms';
import { scenarios } from './faults/cases';
import { checkScenario, matches, type Evidence, type Fault } from './faults/model';
import './fault.css';

function Suite() {
  const [failures, setFailures] = useState<string[]>();
  const [running, setRunning] = useState(false);
  async function check() {
    setRunning(true);
    const results = await Promise.all(
      scenarios.map(async (item) => {
        try {
          return await checkScenario(item);
        } catch {
          return false;
        }
      }),
    );
    setFailures(scenarios.filter((_, i) => !results[i]).map((item) => item.title));
    setRunning(false);
  }
  return (
    <div className="fault-suite">
      <div>
        <h2>Regression tests</h2>
        <p>
          Check that each simulation reproduces the fault and that exactly one change meets every
          goal. This leaves your practice score untouched.
        </p>
        <div role="status">
          {running
            ? 'Checking all cases…'
            : failures && (
                <>
                  <strong>
                    {scenarios.length - failures.length} of {scenarios.length} regression checks
                    passed
                  </strong>
                  {failures.length > 0 && (
                    <ul>
                      {failures.map((name) => (
                        <li key={name}>{name}</li>
                      ))}
                    </ul>
                  )}
                </>
              )}
        </div>
      </div>
      <button type="button" onClick={check} disabled={running}>
        <ListChecks size={18} aria-hidden />
        Run suite
      </button>
    </div>
  );
}

function Investigation({
  item,
  onSolve,
  next,
}: {
  item: Fault;
  onSolve: () => void;
  next: () => void;
}) {
  const [guess, setGuess] = useState<string | number>();
  const [before, setBefore] = useState<Evidence>();
  const [after, setAfter] = useState<Evidence>();
  const [selected, setSelected] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const solved = after && matches(after, item.target);

  async function run(index: number) {
    setError(false);
    setBusy(true);
    setSelected(index);
    setAfter(undefined);
    try {
      const result = await item.trials[index]!.run();
      if (index === 0) {
        if (matches(result, item.initial)) setBefore(result);
        else setError(true);
      } else {
        setAfter(result);
        if (matches(result, item.target)) onSolve();
      }
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fault-grid">
      <div className="fault-task">
        <span className="fault-kicker">{item.area}</span>
        <h2>{item.title}</h2>
        <p>
          <Terms text={item.symptom} />
        </p>
        <h3>1. Predict the outcome</h3>
        <p>
          <Terms text={item.question} />
        </p>
        <div className="fault-options" role="group" aria-label="Your prediction">
          {item.choices.map((value) => (
            <button
              type="button"
              key={value}
              disabled={busy || !!before}
              aria-pressed={guess === value}
              onClick={() => setGuess(value)}
            >
              {value}
            </button>
          ))}
        </div>
        {!before ? (
          <button
            type="button"
            className="primary"
            disabled={busy || guess === undefined}
            onClick={() => run(0)}
          >
            <Play size={15} aria-hidden />
            Run simulation
          </button>
        ) : (
          <>
            <p className="fault-note" role="status">
              <strong>
                {guess === before[item.observe]
                  ? 'Your prediction matched.'
                  : 'Check the original result.'}
              </strong>{' '}
              {item.observe} · {before[item.observe]}
            </p>
            <p>
              <Terms text={item.explanation} />
            </p>
            <h3>2. Test one change</h3>
            <p>
              Each button reruns the original case with one change. Try to meet every goal in the
              table.
            </p>
            <div className="fault-actions">
              {item.trials.slice(1).map((trial, i) => (
                <button
                  type="button"
                  key={trial.label}
                  aria-pressed={selected === i + 1}
                  disabled={busy}
                  onClick={() => run(i + 1)}
                >
                  <Play size={14} aria-hidden />
                  {trial.label}
                </button>
              ))}
            </div>
          </>
        )}
        {error && (
          <p role="alert">
            This run could not reproduce the expected case. Try again or run the suite to check the
            simulation.
          </p>
        )}
      </div>
      <div className="fault-panel">
        <h3>Evidence</h3>
        <p>Original run · {item.trials[0]!.label}</p>
        {!before ? (
          <div className="fault-empty">
            <FlaskConical size={32} aria-hidden />
            <strong>What will the trace show?</strong>
            <span>
              Choose a prediction and run the simulation to reveal your first set of observations.
            </span>
          </div>
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th scope="col">Signal</th>
                  <th scope="col">Original</th>
                  <th scope="col">Changed</th>
                  <th scope="col">Goal</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(before).map(([name, value]) => {
                  const goal = item.target[name];
                  const meets = after && goal !== undefined ? after[name] === goal : undefined;
                  return (
                    <tr key={name}>
                      <th scope="row">{name}</th>
                      <td>{value}</td>
                      <td data-match={meets}>{after?.[name] ?? '–'}</td>
                      <td>{goal ?? '–'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div role="status">
              {busy && 'Running simulation…'}
              {after && (
                <div className="fault-note" data-match={solved}>
                  <strong>{solved ? 'All goals met.' : 'Try a different change.'}</strong>{' '}
                  {item.trials[selected]!.label}
                  {!solved && (
                    <ul>
                      {Object.keys(item.target)
                        .filter((name) => after[name] !== item.target[name])
                        .map((name) => (
                          <li key={name}>
                            {name} · observed {after[name]}, expected {item.target[name]}.
                          </li>
                        ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
            {solved && (
              <>
                <h3>Explore further</h3>
                <p>
                  <Terms text={item.tryNext} />
                </p>
                <button type="button" className="primary" onClick={next}>
                  Next case <ArrowRight size={16} aria-hidden />
                </button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function FaultLab() {
  const [index, setIndex] = useState(0);
  const picker = useRef<HTMLSelectElement>(null);
  const [solved, setSolved] = useState<string[]>([]);
  const item = scenarios[index]!;
  return (
    <section className="fault-lab">
      <span className="fault-kicker">Browser simulation</span>
      <h1>Fault workshop</h1>
      <p>
        Trace a failure, change one thing and check your fix. Browser, identity and gateway rules
        are simulated. Service exercises run shared lab code in memory with fictional data and
        virtual time. No requests leave this page.
      </p>
      <div className="fault-bar">
        <label>
          Failure scenario
          <select
            ref={picker}
            value={index}
            onChange={(event) => setIndex(Number(event.target.value))}
          >
            {scenarios.map((scenario, i) => (
              <option value={i} key={scenario.id}>
                {i + 1}. {scenario.title}
                {solved.includes(scenario.id) ? ' ✓' : ''}
              </option>
            ))}
          </select>
        </label>
        <strong>
          {solved.length} of {scenarios.length} solved this visit
        </strong>
      </div>
      <Investigation
        key={item.id}
        item={item}
        onSolve={() =>
          setSolved((previous) => (previous.includes(item.id) ? previous : [...previous, item.id]))
        }
        next={() => {
          setIndex((index + 1) % scenarios.length);
          picker.current?.focus();
        }}
      />
      <Suite />
      <div className="fault-links">
        <LabLink className="lab-link" href="/learn/http">
          Compare requests in curl and Bruno <ArrowRight size={16} aria-hidden />
        </LabLink>
        <LabLink className="lab-link" href="/learn/debug">
          Debug a request <ArrowRight size={16} aria-hidden />
        </LabLink>
      </div>
    </section>
  );
}
