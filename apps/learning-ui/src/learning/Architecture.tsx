import { LabLink, inBrowser } from '../links';
import { Terms } from './Terms';
import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Braces,
  ChevronRight,
  CodeXml,
  ExternalLink,
  Headphones,
  Monitor,
  Network,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import './architecture.css';

// Pin the teaching examples so future edits cannot move the line references.
const sourceRoot =
  'https://github.com/adamhearst5-byte/api-learning-lab/blob/a3031ef54779b25a6b5c70fbfbe7fbb1c99cdbfa/';
const services = [
  {
    name: 'Learner profile',
    icon: UserRound,
    slug: 'profile',
    field: 'learnerProfile',
    source: 'learner-context.ts#L31',
    returns: 'name and programme',
  },
  {
    name: 'Study modules',
    icon: BookOpen,
    slug: 'modules',
    field: 'studyModules',
    source: 'module-catalogue.ts#L20',
    returns: 'list of modules and their enrolment status',
  },
  {
    name: 'Support requests',
    icon: Headphones,
    slug: 'support-requests',
    field: 'supportRequests',
    source: 'support-request.ts#L138',
    returns: 'list of support requests',
  },
] as const;
const scenarios = {
  success: { label: 'Successful read', account: 'Example adviser', id: 'learner-001' },
  denied: { label: 'Permission denied', account: 'Read-only adviser', id: 'learner-002' },
  missing: { label: 'Missing record', account: 'Example adviser', id: 'learner-999' },
} as const;
type Scenario = keyof typeof scenarios;
type Step = {
  node: 'browser' | 'bff' | 'gateway' | 'rest' | 'response';
  range: string;
  heading: string;
  body: string;
  example: string;
  source: string;
};

function walkthrough(scenario: Scenario, gateway: boolean, api: (typeof services)[number]) {
  const { account, id } = scenarios[scenario];
  const denied = scenario === 'denied';
  const missing = scenario === 'missing';
  const steps: Step[] = [
    {
      node: 'browser',
      range: '1–3',
      heading: 'One click starts one query',
      body: 'React asks Apollo Client for a profile, modules and support requests together. Apollo sends one GraphQL operation with a correlation ID to connect the events across services. A demo role simulates sign-in. The HTTP requests are real.',
      example: 'POST /graphql  ·  LearnerOverview  ·  ' + id,
      source: 'apps/learning-ui/src/client.ts#L72',
    },
    {
      node: 'bff',
      range: '4–9',
      heading: denied ? 'The assignment check stops the read' : 'The backend checks each field',
      body:
        'The backend for frontend (BFF) recognises the demo role and validates the query. Each field’s resolver checks the read scope, which grants permission to perform a read. The domain service checks whether the adviser can access this specific learner. ' +
        (denied
          ? 'This reader has the scope but lacks the assignment. All three fields stop before a REST call.'
          : missing
            ? 'The missing ID is deliberately assigned so the request reaches REST.'
            : 'Both checks pass for this role.'),
      example:
        account + '  ·  portal.read allowed  ·  assignment ' + (denied ? 'denied' : 'allowed'),
      source: 'packages/bff-core/src/services.ts#L55',
    },
  ];
  if (!denied) {
    if (gateway)
      steps.push({
        node: 'gateway',
        range: '10–14',
        heading: 'The gateway checks the application',
        body: 'The BFF starts three parallel calls. Each uses an application grant for its target service. The local proxy checks the simulated grant and applies a rate limit. It assigns a new request ID but keeps the shared correlation ID.',
        example: 'BFF → downstream gateway → REST  ·  3 forwarded calls',
        source: 'apps/demo-bff/src/gateway.ts#L11',
      });
    steps.push({
      node: 'rest',
      range: gateway ? '15' : '10–13, 15',
      heading: 'Three APIs work in parallel',
      body:
        (gateway
          ? 'The gateway forwards each request to its own service. '
          : 'The BFF calls three services directly. It uses a separate simulated application grant for each destination. ') +
        (missing
          ? 'Each service looks up the assigned ID and finds no matching learner.'
          : 'The ' + api.field + ' field gets its ' + api.returns + ' from this endpoint.') +
        ' Select another API to inspect its route. Any of the three can finish first.',
      example:
        'GET /learners/' +
        id +
        '/' +
        api.slug +
        '  →  ' +
        (missing ? '404 learner_not_found' : '200 OK'),
      source: 'packages/fictional-api-core/src/apis/' + api.source,
    });
  }
  steps.push({
    node: 'response',
    range: denied ? '18–22' : gateway ? '16–22' : '17–22',
    heading:
      scenario === 'success'
        ? 'Apollo returns the combined data'
        : 'HTTP 200 can carry field errors',
    body: denied
      ? 'The BFF reports FORBIDDEN on the three fields. GraphQL processed the operation, so the HTTP status is 200. Look for the first denial at stage 9. No downstream service was involved.'
      : missing
        ? 'The BFF translates each REST 404 into a NOT_FOUND field error. GraphQL returns HTTP 200 with null fields and errors. A known learner with no modules would instead have a valid empty list.'
        : 'The BFF validates each response and maps the REST names to GraphQL fields. Apollo returns a single result to React. Compare the shared correlation ID with the different HTTP request IDs in the trace.',
    example:
      'HTTP 200  ·  ' +
      (denied ? 'FORBIDDEN' : missing ? 'NOT_FOUND' : '3 fields returned') +
      '  ·  ' +
      (denied ? 1 : gateway ? 7 : 4) +
      ' HTTP ' +
      (denied ? 'exchange' : 'exchanges'),
    source: 'apps/demo-bff/src/server.ts#L85',
  });
  return steps;
}

export function Architecture() {
  const [scenario, choose] = useState<Scenario>('success');
  const [proxy, toggle] = useState(false);
  const [index, move] = useState(0);
  const [api, pick] = useState<(typeof services)[number]>(services[0]);
  const denied = scenario === 'denied';
  const gateway = !denied && proxy;
  const steps = walkthrough(scenario, gateway, api);
  const current = steps[index]!;
  const last = index === steps.length - 1;
  const { account, id } = scenarios[scenario];
  const go = (node: Step['node']) => move(steps.findIndex((step) => step.node === node));
  return (
    <section className="arc" aria-label="Architecture explorer">
      <h1>Architecture explorer</h1>
      <p>
        Follow a portal request from the browser to the APIs and back. Select a component or step
        through the example.
      </p>
      <div className="arc-panel">
        <div className="arc-tools">
          <div role="group" aria-label="Example scenario">
            {(Object.keys(scenarios) as Scenario[]).map((key) => (
              <button
                key={key}
                aria-pressed={scenario === key}
                onClick={() => {
                  choose(key);
                  move(0);
                }}
              >
                {scenarios[key].label}
              </button>
            ))}
          </div>
          <label>
            <input
              type="checkbox"
              role="switch"
              checked={gateway}
              disabled={denied}
              onChange={(e) => {
                toggle(e.target.checked);
                move(0);
              }}
            />
            Include gateway
          </label>
        </div>
        <div className="arc-map">
          <div className="arc-caption">
            <strong>Example</strong>
            {account} · {id}
          </div>
          <div className="arc-flow">
            <button
              className="arc-node"
              aria-pressed={current.node === 'browser'}
              onClick={() => go('browser')}
            >
              <Monitor />
              Browser<small>React + Apollo</small>
            </button>
            <ChevronRight aria-hidden="true" />
            <button
              className="arc-node arc-backend"
              aria-pressed={current.node === 'bff'}
              onClick={() => go('bff')}
            >
              <Braces />
              GraphQL BFF<small>{denied ? 'Access denied' : '3 resolvers'}</small>
            </button>
            {gateway && (
              <>
                <ChevronRight aria-hidden="true" />
                <button
                  className="arc-node arc-proxy"
                  aria-pressed={current.node === 'gateway'}
                  onClick={() => go('gateway')}
                >
                  <ShieldCheck />
                  Gateway<small>Downstream</small>
                </button>
              </>
            )}
            <ChevronRight aria-hidden="true" />
            <div
              className="arc-services"
              role="group"
              aria-label={denied ? 'REST services skipped' : 'Parallel REST services'}
            >
              {services.map((item) => (
                <button
                  disabled={denied}
                  className="arc-node"
                  key={item.field}
                  aria-pressed={current.node === 'rest' && api === item}
                  onClick={() => {
                    pick(item);
                    go('rest');
                  }}
                >
                  <item.icon />
                  {item.name}
                  <small>{denied ? 'Skipped' : scenario === 'missing' ? '404' : '200'}</small>
                </button>
              ))}
            </div>
          </div>
          <button className="arc-return" aria-pressed={last} onClick={() => go('response')}>
            <ArrowLeft />
            Response to browser
          </button>
        </div>
        <div className="arc-story">
          <div className="arc-step">
            <strong>
              Step {index + 1} of {steps.length}
            </strong>
            <small>Trace stages {current.range}</small>
            <div>
              <button disabled={!index} onClick={() => move(index - 1)}>
                <ArrowLeft />
                Back
              </button>
              <button className="primary" onClick={() => move(last ? 0 : index + 1)}>
                {last ? 'Restart' : 'Next'}
                <ArrowRight />
              </button>
            </div>
          </div>
          <div aria-live="polite" aria-atomic="true">
            <h2>{current.heading}</h2>
            <p>
              <Terms text={current.body} />
            </p>
            <code>{current.example}</code>
            <LabLink href={sourceRoot + current.source} target="_blank" rel="noreferrer">
              <CodeXml />
              View source · {current.source.split('/').pop()}
              <ExternalLink />
            </LabLink>
          </div>
        </div>
      </div>
      <div className="arc-try">
        <Network />
        <div>
          <strong>Compare with a request</strong>
          <small>
            This diagram illustrates possible routes.{' '}
            {denied
              ? 'The assignment check happens before either route.'
              : inBrowser
                ? 'The browser uses direct calls. Explore the gateway in the operations lab.'
                : gateway
                  ? 'Start the lab with npm run dev -- --gateway to use the proxy.'
                  : 'Start the lab with npm run dev for direct calls. Stages 14 and 16 are skipped.'}
          </small>
        </div>
        <LabLink
          href={
            denied
              ? '/learn/lesson/permissions'
              : scenario === 'missing'
                ? '/learn/playground'
                : '/learn/lesson/trace'
          }
        >
          {denied
            ? 'Try permissions'
            : scenario === 'missing'
              ? 'Open playground'
              : 'Trace a request'}
          <ArrowRight />
        </LabLink>
      </div>
    </section>
  );
}
