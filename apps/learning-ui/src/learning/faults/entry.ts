import type { Fault } from './model';

function interaction(policy: 'each' | 'silent' | 'shared') {
  let prompts = 0;
  for (let tab = 0; tab < 3; tab++) {
    if (policy === 'each' || (policy === 'shared' && prompts === 0)) prompts++;
  }
  return {
    Selection: 'One demo adviser',
    'Silent result': 'Interaction required',
    Prompts: prompts,
    'Business calls': 0,
    State: prompts ? 'Waiting for user' : 'Blocked',
  };
}
function dispatch(mode: 'drop' | 'stop' | 'attach') {
  const acquired = mode !== 'stop';
  const sent = acquired && mode === 'attach';
  return {
    Acquisition: acquired ? 'Ready' : 'Failed',
    Authorization: sent ? 'Present' : 'Absent',
    POST: acquired ? 'Sent' : 'Stopped',
    HTTP: acquired ? (sent ? 200 : 401) : 'None',
  };
}
function preflight(allow: 'other' | 'local' | 'incomplete') {
  const origin = allow === 'other' ? 'preview' : 'local';
  const headers = allow !== 'incomplete';
  const permitted = origin === 'local' && headers;
  return {
    'Page origin': 'local',
    'Allowed origin': origin,
    'Required headers': headers ? 'Allowed' : 'Incomplete',
    OPTIONS: permitted ? 204 : 403,
    POST: permitted ? 'Sent' : 'Blocked',
    'Resolver calls': Number(permitted),
  };
}
function strict(header: string) {
  const ok = /^[A-Za-z0-9_-]{1,80}$/.test(header);
  return {
    'X-Correlation-ID': header || 'Missing',
    HTTP: ok ? 200 : 400,
    'Diagnostic ID': ok ? header : 'new-ref-02',
    'Last step': ok ? 'GraphQL' : 'Metadata check',
    'Resolver calls': Number(ok),
  };
}
function credentials(change: 'recipient' | 'expired' | 'rotated' | 'future' | 'renewed') {
  const now = 60;
  const exp = change === 'expired' ? 55 : 90;
  const nbf = change === 'future' ? 65 : 45;
  const kid = change === 'rotated' ? 'previous' : 'current';
  const aud = change === 'recipient' ? 'catalogue' : 'bff';
  const failure =
    aud !== 'bff'
      ? 'Audience'
      : now >= exp
        ? 'Expired'
        : now < nbf
          ? 'Too early'
          : kid !== 'current'
            ? 'Unknown key'
            : 'None';
  return {
    iss: 'lab',
    aud,
    'Clock (s)': now,
    'nbf (s)': nbf,
    'exp (s)': exp,
    kid,
    HTTP: failure === 'None' ? 200 : 401,
    Failure: failure,
  };
}
function config(profile: 'preview' | 'tenant' | 'local') {
  const host = profile === 'preview' ? 'static demo' : 'loopback';
  const issuer = profile === 'tenant' ? 'other' : 'lab';
  const ready = host === 'loopback' && issuer === 'lab';
  return {
    Mode: 'Local simulation',
    Host: host,
    Issuer: issuer,
    'Startup check': ready ? 'Ready' : host !== 'loopback' ? 'Wrong host' : 'Wrong issuer',
    Dispatch: ready ? 'Allowed' : 'Stopped',
  };
}

export const entryFaults: Fault[] = [
  {
    id: 'signin',
    area: 'Browser',
    title: 'Sign-in keeps repeating',
    symptom:
      'Three panels request access at once. Each panel tries to start interactive recovery while the user is still choosing how to sign in.',
    question: 'How many prompts will open?',
    observe: 'Prompts',
    choices: [0, 1, 3],
    initial: { Prompts: 3, 'Business calls': 0 },
    target: { Prompts: 1, 'Business calls': 0 },
    trials: [
      { label: 'Start recovery per panel', run: () => interaction('each') },
      { label: 'Share one user-initiated recovery', run: () => interaction('shared') },
      { label: 'Keep all three panels silent', run: () => interaction('silent') },
    ],
    explanation:
      'Recovery needs a single owner. Let other panels wait during interaction and hold business requests until access is restored.',
    tryNext:
      'Compare opening too many prompts with leaving the user blocked. Check the business call count in both cases.',
  },
  {
    id: 'header',
    area: 'Browser',
    title: 'A request loses its identity',
    symptom:
      'Acquisition succeeds but the final browser link drops the Authorization header before the request leaves.',
    question: 'Which HTTP outcome will the browser see?',
    observe: 'HTTP',
    choices: [200, 401, 'None'],
    initial: { HTTP: 401, Authorization: 'Absent' },
    target: { HTTP: 200, Authorization: 'Present' },
    trials: [
      { label: 'Drop the header', run: () => dispatch('drop') },
      { label: 'Simulate failed acquisition and stop', run: () => dispatch('stop') },
      { label: 'Attach the acquired grant', run: () => dispatch('attach') },
    ],
    explanation:
      'A dropped header produces an anonymous request. Failed acquisition should stop dispatch entirely. Inspect presence and outcome only.',
    tryNext:
      'Try the fresh tab case in the debugging lab. Compare its HTTP result with the stopped request here.',
  },
  {
    id: 'cors',
    area: 'Browser',
    title: 'The POST never leaves',
    symptom:
      'A cross-origin browser request needs preflight. The policy permits the preview origin while this page uses the local origin.',
    question: 'What will appear for the POST?',
    observe: 'POST',
    choices: ['Sent', 'Blocked'],
    initial: { OPTIONS: 403, POST: 'Blocked' },
    target: { OPTIONS: 204, POST: 'Sent', 'Resolver calls': 1 },
    trials: [
      { label: 'Preview policy', run: () => preflight('other') },
      {
        label: 'Allow the local origin without required headers',
        run: () => preflight('incomplete'),
      },
      { label: 'Allow the exact local origin and required headers', run: () => preflight('local') },
    ],
    explanation:
      'This model rejects the OPTIONS request at the edge before a resolver can run. A terminal client can send a request without the browser’s preflight.',
    tryNext:
      'Compare the two failing policies. In DevTools, look for OPTIONS separately from POST. The ordinary local portal uses a same-origin proxy.',
  },
  {
    id: 'metadata',
    area: 'Gateway',
    title: 'A strict route returns 400',
    symptom:
      'The strict exercise requires a tracking header before GraphQL. The client omitted it.',
    question: 'How many resolvers will run?',
    observe: 'Resolver calls',
    choices: [0, 1, 3],
    initial: { HTTP: 400, 'Resolver calls': 0 },
    target: { HTTP: 200, 'Resolver calls': 1 },
    trials: [
      { label: 'No tracking header', run: () => strict('') },
      { label: 'Send a bounded reference', run: () => strict('lesson-01') },
      { label: 'Send a value with spaces', run: () => strict('lesson 01') },
    ],
    explanation:
      'This stricter simulated route issues a fresh diagnostic reference on rejection. The normal local entry can replace a missing ID and continue.',
    tryNext:
      'Inspect the tracking ID and last step separately. Would a change to the query fix a missing header?',
  },
  {
    id: 'claims',
    area: 'Gateway',
    title: 'A signed-in caller gets 401',
    symptom:
      'The lab issuer is trusted. The gateway expects the BFF audience, but the selected token was issued for the catalogue.',
    question: 'Which claim check will fail?',
    observe: 'Failure',
    choices: ['Expired', 'Audience', 'Unknown key'],
    initial: { Failure: 'Audience', HTTP: 401 },
    target: { Failure: 'None', HTTP: 200 },
    trials: [
      { label: 'Catalogue token', run: () => credentials('recipient') },
      { label: 'Expired BFF token', run: () => credentials('expired') },
      { label: 'Previous key outside trusted set', run: () => credentials('rotated') },
      { label: 'Current BFF token', run: () => credentials('renewed') },
      { label: 'Token valid in five seconds', run: () => credentials('future') },
    ],
    explanation:
      'Compare issuer (iss), recipient (aud), validity window (nbf to exp) and trusted key ID (kid). This is a claim model. It performs no cryptographic verification.',
    tryNext:
      'Try each rejected token. Notice how the same outward HTTP status can have different internal causes.',
  },
];

export const environment: Fault = {
  id: 'environment',
  area: 'Configuration',
  title: 'It works on another machine',
  symptom:
    'The launcher expects loopback and the lab issuer. A copied configuration selects the static demo host instead.',
  question: 'What will the startup check report?',
  observe: 'Startup check',
  choices: ['Wrong issuer', 'Wrong host', 'Ready'],
  initial: { 'Startup check': 'Wrong host', Dispatch: 'Stopped' },
  target: { 'Startup check': 'Ready', Dispatch: 'Allowed' },
  trials: [
    { label: 'Preview preset', run: () => config('preview') },
    { label: 'Local simulation preset', run: () => config('local') },
    { label: 'Other issuer preset', run: () => config('tenant') },
  ],
  explanation:
    'Compare the active mode, intended host and issuer before sending a request. A configuration mismatch should stop the exercise without exposing credentials.',
  tryNext:
    'Switch from a wrong host to a wrong issuer. Which safe configuration field explains each failure?',
};
