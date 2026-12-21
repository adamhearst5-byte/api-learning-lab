import { LabLink } from '../links';
import { useRef, useState } from 'react';
import {
  ArrowRight,
  Fingerprint,
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { Role } from '../client';
import { Terms } from './Terms';
import { Workshop, type Fault, type Target } from './identity/workshop';
import './identity.css';

const exercises = [
  {
    id: 'code',
    title: 'Sign in with PKCE',
    icon: Fingerprint,
    intro:
      'In PKCE the browser makes a random value called a verifier. It keeps that value private and sends a SHA-256 hash of it as the challenge. The fictional issuer ties a one-use authorisation code to that challenge.',
    question: 'Can the code be exchanged with a different verifier? Try both routes.',
  },
  {
    id: 'policy',
    title: 'Check access',
    icon: ShieldCheck,
    intro:
      'The inbound gateway checks who issued the access token and which API should accept it. The BFF verifies it again, then checks the scope and the learner assignment.',
    question:
      'Try reading learner-002 as the reader. Then change only the credential. Where does each attempt stop?',
  },
  {
    id: 'app',
    title: 'Compare app grants',
    icon: KeyRound,
    intro:
      'The BFF uses its own application grant to call a REST API. Two simultaneous calls can share one grant acquisition when both the audience and scope match.',
    question:
      'Run two calls twice. Change the permission, then advance the clock. Which run needs a new grant?',
  },
  {
    id: 'msal',
    title: 'Rehearse MSAL',
    icon: Users,
    intro:
      'Microsoft Authentication Library (MSAL) helps apps sign in and acquire tokens. This exercise models the choices an app makes around acquireTokenSilent. It uses a fictional account and never opens a real sign-in window.',
    question:
      'Try a silent request, require interaction, and recover with one explicit prompt. What happens to the original request?',
  },
] as const;

const credentials: Record<Fault, string> = {
  valid: 'Valid access token',
  missing: 'Missing credential',
  id: 'ID token sent to API',
  issuer: 'Wrong issuer',
  audience: 'Wrong audience',
  early: 'Not active yet',
  expired: 'At expiry',
  signature: 'Invalid signature',
  retired: 'Rotate key and retire the old one',
};
const reasons = {
  missing: 'The gateway needs a credential before it can identify the caller.',
  audience:
    'The audience (aud) names a different recipient. An ID token goes to the portal. A catalogue grant goes to the catalogue. The BFF needs its own access token.',
  issuer:
    'The issuer (iss) must match the configured identity provider, even when a signature verifies.',
  early: 'The clock is still before the not-before time (nbf). The credential is not active yet.',
  expired:
    'At the expiry time (exp) the credential has reached the end of its lifetime. Acquire a fresh one.',
  signature: 'The signature check failed. The gateway cannot trust the signed claims.',
  retired:
    'The old key ID (kid) has left the trusted public key set. Choose a valid access token to try the replacement key.',
  purpose: 'This kind of credential cannot authorise this operation.',
  scope: 'The read-only role lacks portal.write. The action is blocked before a record lookup.',
  assignment:
    'The caller can read profiles, but this learner is outside their assignments. Try learner-001.',
  accepted:
    'The identity, action and record checks all passed. The BFF could now request a separate application grant.',
};

interface Report {
  title: string;
  detail: string;
  lines: string[];
  blocked?: boolean;
}
type Phase = 'out' | 'issued' | 'in' | 'prompt';
type Exercise = (typeof exercises)[number];

function ExercisePanel({ exercise }: { exercise: Exercise }) {
  const [model] = useState(() => new Workshop());
  const [role, setRole] = useState<Role>('adviser');
  const [phase, setPhase] = useState<Phase>('out');
  const [learner, setLearner] = useState<'learner-001' | 'learner-002'>('learner-002');
  const [action, setAction] = useState<'read' | 'write'>('read');
  const [fault, setFault] = useState<Fault>('valid');
  const [target, setTarget] = useState<Target>('modules');
  const [report, show] = useState<Report>();
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const { id } = exercise;
  const msal = id === 'msal';
  const signedIn = phase === 'in' || phase === 'prompt';
  async function run(work: () => Promise<Report>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      show(await work());
    } catch {
      model.signOut();
      setPhase('out');
      show({
        title: 'Exercise unavailable',
        detail:
          'Use a current browser on localhost or HTTPS with Web Crypto enabled. Then restart this exercise.',
        lines: [],
        blocked: true,
      });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  function signOut() {
    model.signOut();
    setPhase('out');
    show({
      title: 'Signed out',
      detail:
        'The local account and credentials have been cleared. Choose an account to start again.',
      lines: ['Cached user access cleared'],
    });
  }
  async function redeem(original = true, method?: string): Promise<Report> {
    if (method) await model.begin(role);
    const status = await model.exchange(original);
    if (status !== 'signed-in') {
      setPhase('out');
      return {
        title: 'Exchange refused',
        blocked: true,
        detail:
          'The challenge and verifier did not match. Begin a fresh sign-in to get a new code.',
        lines: ['One-use code consumed', 'No credentials issued'],
      };
    }
    setPhase('in');
    return {
      title: method && method !== 'sign-in' ? 'Interaction complete' : 'Signed in',
      detail:
        method === 'sign-in'
          ? 'The fictional account is now selected. Try the silent path before requesting a prompt.'
          : method
            ? 'The simulated ' +
              method +
              ' restored access. Try silent acquisition again. No pending action was replayed.'
            : 'The original verifier reproduced the challenge. An ID token describes the user to the portal. A delegated access token lets the BFF check what that user can do.',
      lines: ['PKCE challenge matched', 'ID token · portal', 'Access token · BFF'],
    };
  }
  async function access(): Promise<Report> {
    const { status, decision } = await model.check(role, learner, action, fault);
    const lines =
      status === 401
        ? ['Inbound gateway · rejected', 'BFF · skipped']
        : [
            'Inbound gateway · verified',
            'BFF · verified again',
            'Scope · ' + (decision === 'scope' ? 'denied' : 'allowed'),
            'Assignment · ' +
              (decision === 'scope' ? 'skipped' : decision === 'assignment' ? 'denied' : 'allowed'),
          ];
    return {
      title:
        status === 401
          ? '401 · Authentication failed'
          : status === 403
            ? '403 · Permission denied'
            : '200 · Access allowed',
      detail: reasons[decision],
      blocked: status !== 200,
      lines,
    };
  }
  async function grants(seconds: number): Promise<Report> {
    const result = await model.parallel(target, seconds);
    return {
      title:
        result.issued +
        ' new ' +
        (result.issued === 1 ? 'grant' : 'grants') +
        ' · ' +
        result.calls +
        ' simulated calls',
      detail: result.issued
        ? 'One caller acquired a grant and the other shared that work. Each call still passed its own gateway and service checks.'
        : 'Both calls reused a cached grant. The lab renews within five seconds of expiry, even if a grant is still valid.',
      lines: [
        'Clock · ' + result.now + ' seconds',
        result.aud + ' · ' + result.scope,
        ...result.decisions.map((d, i) => 'Call ' + (i + 1) + ' · ' + d),
      ],
    };
  }
  async function silent(condition: 'normal' | 'expired' | 'consent'): Promise<Report> {
    if (condition === 'expired') model.advance(60);
    if (condition === 'consent') model.requireInteraction();
    const result = await model.silent();
    if (result === 'interaction') {
      setPhase('prompt');
      return {
        title: 'Interaction required',
        blocked: true,
        detail:
          'The silent attempt needs fresh consent. Stop the request and let the user choose how to continue. In MSAL this is an InteractionRequiredAuthError.',
        lines: ['acquireTokenSilent · stopped', 'Business requests sent · 0'],
      };
    }
    return {
      title: result === 'renewed' ? 'Renewed silently' : 'Cache hit',
      detail:
        result === 'renewed'
          ? 'The cached access expired. In this scenario silent renewal succeeded without a prompt.'
          : 'The selected account already has usable access for this scope. Try changing the consent requirement.',
      lines: ['acquireTokenSilent · ' + result, 'Interactive prompts · 0'],
    };
  }
  return (
    <div className="identity-panel">
      <section>
        <h2>{exercise.title}</h2>
        <p>
          <Terms text={exercise.intro} />
        </p>
        <div className="identity-task">{exercise.question}</div>
        <fieldset disabled={busy}>
          {id !== 'app' && (
            <label>
              Fictional account
              <select
                value={role}
                onChange={(e) => {
                  model.signOut();
                  setPhase('out');
                  setRole(e.target.value as Role);
                  show(undefined);
                }}
              >
                <option value="adviser">Example adviser</option>
                <option value="reader">Read-only adviser</option>
              </select>
            </label>
          )}
          {id === 'code' && phase === 'out' && (
            <button
              className="primary"
              onClick={() =>
                void run(async () => {
                  await model.begin(role);
                  setPhase('issued');
                  return {
                    title: 'Code issued',
                    detail:
                      'The issuer saved the challenge with a short-lived code. Choose a verifier to see what happens during exchange.',
                    lines: [
                      'Random verifier created',
                      'S256 challenge registered',
                      'Single-use code ready',
                    ],
                  };
                })
              }
            >
              Start sign-in <ArrowRight />
            </button>
          )}
          {id === 'code' && phase === 'issued' && (
            <>
              <button className="primary" onClick={() => void run(() => redeem())}>
                Exchange code
              </button>
              <button onClick={() => void run(() => redeem(false))}>
                Try a different verifier
              </button>
            </>
          )}
          {id === 'policy' && (
            <>
              <label>
                Action
                <select
                  value={action}
                  onChange={(e) => {
                    setAction(e.target.value as typeof action);
                    show(undefined);
                  }}
                >
                  <option value="read">Read profile</option>
                  <option value="write">Create support case</option>
                </select>
              </label>
              <label>
                Record
                <select
                  value={learner}
                  onChange={(e) => {
                    setLearner(e.target.value as typeof learner);
                    show(undefined);
                  }}
                >
                  <option>learner-001</option>
                  <option>learner-002</option>
                </select>
              </label>
              <label>
                Credential scenario
                <select
                  value={fault}
                  onChange={(e) => {
                    setFault(e.target.value as Fault);
                    show(undefined);
                  }}
                >
                  {Object.entries(credentials).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <button className="primary" onClick={() => void run(access)}>
                Check access <ArrowRight />
              </button>
            </>
          )}
          {id === 'app' && (
            <>
              <label>
                Application permission
                <select
                  value={target}
                  onChange={(e) => {
                    setTarget(e.target.value as Target);
                    show(undefined);
                  }}
                >
                  <option value="modules">Catalogue · read modules</option>
                  <option value="cases">Support · read cases</option>
                  <option value="create">Support · write cases</option>
                </select>
              </label>
              <button className="primary" onClick={() => void run(() => grants(0))}>
                Run two calls
              </button>
              <button onClick={() => void run(() => grants(56))}>Advance 56s and run</button>
              <button onClick={() => void run(() => grants(61))}>Advance 61s and run</button>
            </>
          )}
          {msal && phase === 'out' && (
            <button className="primary" onClick={() => void run(() => redeem(true, 'sign-in'))}>
              Simulate sign-in
            </button>
          )}
          {msal && phase === 'in' && (
            <>
              <button className="primary" onClick={() => void run(() => silent('normal'))}>
                Acquire silently
              </button>
              <button onClick={() => void run(() => silent('expired'))}>Expire and renew</button>
              <button onClick={() => void run(() => silent('consent'))}>Require interaction</button>
            </>
          )}
          {msal && phase === 'prompt' && (
            <>
              <button className="primary" onClick={() => void run(() => redeem(true, 'popup'))}>
                Simulate popup
              </button>
              <button onClick={() => void run(() => redeem(true, 'redirect'))}>
                Simulate redirect
              </button>
            </>
          )}
          {signedIn && (
            <button onClick={signOut}>
              <LogOut />
              Sign out
            </button>
          )}
        </fieldset>
        <small>
          {id === 'policy'
            ? 'These are simulated policy statuses. In the sandbox, a resolver denial can also appear inside HTTP 200.'
            : id === 'app'
              ? 'The clock starts at zero. Each grant lasts 60 seconds. No real records are changed.'
              : msal
                ? 'Switching account clears the previous session. Both recovery choices stay in this page.'
                : 'PKCE stands for Proof Key for Code Exchange.'}
        </small>
      </section>
      <section className="identity-output" role="status" aria-live="polite" aria-busy={busy}>
        <div className="identity-tag">Simulation result</div>
        {report ? (
          <>
            <h2 className={report.blocked ? 'identity-stopped' : 'identity-ok'}>{report.title}</h2>
            <ol>
              {report.lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
            <p>
              <Terms text={report.detail} />
            </p>
          </>
        ) : (
          <>
            <h2>Predict the outcome</h2>
            <p>Pick your settings and run the exercise. Each decision will appear here in order.</p>
          </>
        )}
      </section>
    </div>
  );
}

export function IdentityLab() {
  const [index, select] = useState(0);
  const [generation, reset] = useState(0);
  const exercise = exercises[index]!;
  return (
    <section className="identity-lab">
      <div className="identity-tag">Browser simulation</div>
      <h1>Identity workshop</h1>
      <p>
        Follow a fictional sign-in from the browser to the API. Web Crypto creates temporary signing
        keys in memory. Everything runs here, with no Microsoft connection or changes to your
        sandbox.
      </p>
      <div className="identity-sections" role="group" aria-label="Identity exercises">
        {exercises.map(({ icon: Icon, title, id }, i) => (
          <button key={id} aria-pressed={index === i} onClick={() => select(i)}>
            <Icon /> {i + 1}. {title}
          </button>
        ))}
      </div>
      <ExercisePanel key={exercise.id + generation} exercise={exercise} />
      <div className="identity-foot">
        <button onClick={() => reset((g) => g + 1)}>
          <RefreshCw />
          Restart exercise
        </button>
        <small>Changing exercise clears its state.</small>
        {index < exercises.length - 1 ? (
          <button onClick={() => select(index + 1)}>
            Next exercise <ArrowRight />
          </button>
        ) : (
          <LabLink className="lab-link" href="/learn/lesson/permissions">
            Try the permissions lesson <ArrowRight />
          </LabLink>
        )}
      </div>
      <details>
        <summary>How this differs from a live integration</summary>
        <p>
          The browser plays the roles of the issuer, gateways, BFF and services. Each proof contains
          signed fictional claims. The exercise verifies signatures with a temporary public key. It
          never accepts external tokens.
        </p>
        <p>
          In a real integration the identity provider holds its own private key. A protected API
          uses a trusted token library and a configured issuer’s public keys to validate access. The
          app uses MSAL for account selection, sign-in and renewal.
        </p>
        <a
          className="lab-link"
          href="https://learn.microsoft.com/en-us/entra/msal/javascript/browser/acquire-token"
          target="_blank"
          rel="noreferrer"
        >
          Microsoft’s guide to browser token acquisition <ArrowRight />
        </a>
      </details>
    </section>
  );
}
