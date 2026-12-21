import { useLayoutEffect, useRef, useState } from 'react';
import { CheckCircle2, CircleAlert } from 'lucide-react';
import { Terms } from '../Terms';

const checks = [
  {
    topic: 'Record permissions',
    proposal:
      'A reader can read one assigned learner. Allow the same reader to fetch another learner by changing the ID.',
    accept: false,
    evidence:
      'The role permits reading, but the assignment still matters. Test for FORBIDDEN before the second lookup reaches the catalogue.',
  },
  {
    topic: 'Cross-origin requests',
    proposal:
      'Allow only the configured portal origin for CORS. Apply authentication and authorisation to the actual operation separately.',
    accept: true,
    evidence:
      'CORS controls which browser origins can read responses. Verify the allowed origin and an unrelated origin, then check that an unauthenticated request still fails.',
  },
  {
    topic: 'Cross-site request forgery',
    proposal:
      'A new feature uses session cookies. Accept every write that carries a valid cookie, because other websites cannot read the response.',
    accept: false,
    evidence:
      'A browser may send cookies on a cross-site request. Verify that a write lacking the required CSRF protection is rejected and leaves the record unchanged.',
  },
  {
    topic: 'Query limits',
    proposal:
      'Keep the edge size and rate limits. Also reject GraphQL queries above the configured depth before running a resolver.',
    accept: true,
    evidence:
      'A small query can still nest many fields. Test the depth boundary and one level beyond it. Also review query breadth and total cost.',
  },
  {
    topic: 'Log redaction',
    proposal: 'Record the complete request in the log whenever a permission check fails.',
    accept: false,
    evidence:
      'Headers and variables can contain credentials or personal details. Record a correlation ID, service, status and safe code. Test that a fictional private marker is absent.',
  },
  {
    topic: 'Dependency update',
    proposal:
      'A package update passes the unit tests. Skip the lockfile review and dependency checks.',
    accept: false,
    evidence:
      'Inspect direct and indirect changes in the lockfile. Check advisory results, investigate findings and record what was verified before release.',
  },
  {
    topic: 'Keyboard recovery',
    proposal:
      'When a request fails, announce the failure, keep Retry keyboard accessible and restore focus to the opener after a dialog closes.',
    accept: true,
    evidence:
      'Try this with only Tab, Enter and Escape. Confirm visible focus, a text explanation and a way forward. A screen reader check is a separate step.',
  },
];

function KeyboardDrill() {
  const dialog = useRef<HTMLDialogElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const [recovered, setRecovered] = useState(false);
  const [outcome, setOutcome] = useState('');
  function launch() {
    setRecovered(false);
    setOutcome('');
    dialog.current?.showModal();
  }
  function checkFocus() {
    const restored = document.activeElement === launcher.current;
    setOutcome(
      (recovered ? 'The retry succeeded.' : 'You closed the example before retrying.') +
        ' ' +
        (restored
          ? 'Focus returned to the launch button.'
          : 'Focus moved away from the launch button. Try opening it with Enter.'),
    );
  }
  return (
    <>
      <h3>Verify keyboard recovery</h3>
      <p>
        Use Tab to reach the launch button and Enter to open a failed lookup. Retry with Enter, then
        press Escape. Check where the focus ring lands.
      </p>
      <button ref={launcher} onClick={launch}>
        Launch keyboard drill
      </button>
      <p role="status">{outcome}</p>
      <dialog
        ref={dialog}
        aria-labelledby="ops-drill-title"
        aria-describedby="ops-drill-message"
        onClose={checkFocus}
      >
        <h2 id="ops-drill-title">Example lookup</h2>
        <p role="status" id="ops-drill-message">
          {recovered
            ? 'Retry succeeded. The catalogue returned two modules.'
            : 'The catalogue was unavailable. Retry the lookup.'}
        </p>
        <div className="ops-actions">
          <button className="primary" onClick={() => setRecovered(true)}>
            Retry lookup
          </button>
          <button onClick={() => dialog.current?.close()}>Close example</button>
        </div>
      </dialog>
    </>
  );
}

export function ReleaseReview() {
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [index, setIndex] = useState(0);
  const check = checks[index]!;
  const answered = answers[index] !== undefined;
  const correct = answers[index] === check.accept;
  const missed = checks.filter((c, i) => answers[i] !== undefined && c.accept !== answers[i]);
  const end = index === checks.length - 1;
  const first = useRef<HTMLButtonElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const started = useRef(false);
  useLayoutEffect(() => {
    if (answered) started.current = true;
    if (started.current) (answered ? next : first).current?.focus({ preventScroll: true });
  }, [answered]);
  function reset() {
    setAnswers([]);
    setIndex(0);
  }

  return (
    <section className="ops-card">
      <h2>3. Review a release</h2>
      <p>
        Judge seven fictional changes. Describe the test you would ask for before revealing each
        answer. This exercise runs no security scans.
      </p>
      <div className="ops-review" aria-live="polite">
        <strong>
          {index + 1} of {checks.length} · {check.topic}
        </strong>
        <p>
          <Terms text={check.proposal} />
        </p>
        {answered && (
          <>
            <strong className={correct ? 'ops-ok' : 'ops-warn'}>
              {correct ? <CheckCircle2 /> : <CircleAlert />}
              {correct ? 'Good judgement' : 'Review this one'} ·{' '}
              {check.accept ? 'Approve' : 'Request changes'}
            </strong>
            <p>
              <Terms text={check.evidence} />
            </p>
            {end && (
              <p>
                <strong>
                  {answers.length - missed.length} of {checks.length} correct.
                </strong>{' '}
                {missed.length
                  ? 'Revisit ' + missed.map((c) => c.topic.toLowerCase()).join(', ') + '.'
                  : 'Now explain how each test could fail.'}
              </p>
            )}
          </>
        )}
      </div>
      <div className="ops-actions">
        <button ref={first} disabled={answered} onClick={() => setAnswers([...answers, true])}>
          Approve
        </button>
        <button disabled={answered} onClick={() => setAnswers([...answers, false])}>
          Request changes
        </button>
        <button
          className="primary"
          ref={next}
          disabled={!answered}
          onClick={() => (end ? reset() : setIndex(index + 1))}
        >
          {end ? 'Try review again' : 'Next proposal'}
        </button>
      </div>
      <KeyboardDrill />
    </section>
  );
}
