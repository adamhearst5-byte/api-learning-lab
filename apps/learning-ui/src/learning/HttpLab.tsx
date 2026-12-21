import { LabLink, inBrowser } from '../links';
import { Terms } from './Terms';
import { useState } from 'react';
import { ArrowRight, Check, Copy, Terminal } from 'lucide-react';
import './http-lab.css';

import {
  createLabStore,
  createModuleCatalogueApi,
  MODULE_CATALOGUE_AUDIENCE,
  MODULE_CATALOGUE_SCOPES,
} from '@lab/fictional-api-core';
const query =
  'query GetStudyModules($id: ID!) { studyModules(learnerId: $id) { moduleId title credits } }';
function Compare({ id }: { id: string }) {
  const [result, set] = useState<string[]>([]);
  const [busy, wait] = useState(false);
  async function run() {
    wait(true);
    try {
      const rest = createModuleCatalogueApi({
        store: createLabStore(),
        now: () => new Date(),
        newId: () => crypto.randomUUID(),
        verifyToken: async (label) =>
          label === 'demo-modules'
            ? {
                subject: 'course',
                audience: MODULE_CATALOGUE_AUDIENCE,
                scopes: [MODULE_CATALOGUE_SCOPES.read],
              }
            : null,
      });
      const direct = await rest.handle({
        method: 'GET',
        path: '/learners/' + id + '/modules',
        headers: { authorization: 'Bearer demo-modules' },
      });
      const graph = await fetch('/graphql', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: 'Bearer demo-reader',
          'x-channel': 'LEARNING_PORTAL',
        },
        body: JSON.stringify({ query, variables: { id } }),
      });
      set([
        'REST · HTTP ' + direct.status + '\n' + JSON.stringify(direct.body, null, 2),
        'GraphQL · HTTP ' + graph.status + '\n' + JSON.stringify(await graph.json(), null, 2),
      ]);
    } catch {
      set(['Unable to compare responses. Reload and try again.']);
    } finally {
      wait(false);
    }
  }
  return (
    <div>
      <button className="primary" disabled={busy} onClick={() => void run()}>
        Run both requests
      </button>
      <div className="curl-commands" aria-live="polite">
        {result.map((text) => (
          <pre className="curl-output" key={text}>
            {text}
          </pre>
        ))}
      </div>
    </div>
  );
}
const lookups = [
  {
    id: 'learner-001',
    title: 'Enrolled learner',
    file: '01-get-study-modules',
    rest: '200 · Three items',
    gql: '200 · Three modules',
    why: 'Compare the first title, TypeScript Fundamentals. The service maps credit_value to credits. The query asks for just three fields, so delivery is omitted.',
  },
  {
    id: 'learner-003',
    title: 'Empty list',
    file: '02-empty-list',
    rest: '200 · items is []',
    gql: '200 · studyModules is []',
    why: 'The learner exists. Both APIs return an empty array. A screen can safely show “No modules” without a retry.',
  },
  {
    id: 'learner-999',
    title: 'Missing learner',
    file: '03-unknown-learner',
    rest: '404 · learner_not_found',
    gql: '200 · null and NOT_FOUND',
    why: 'REST reports a missing record through HTTP. GraphQL completed a valid query and describes the failed field in errors[0].extensions.code. Check the body even when the HTTP status is 200.',
  },
  {
    id: 'learner-002',
    title: 'Unassigned learner',
    file: '06-unassigned-learner',
    rest: '200 · Two items',
    gql: '200 · null and FORBIDDEN',
    why: 'The direct request represents a service with catalogue access. The reader lacks an assignment to this learner. The GraphQL backend blocks the field before making a REST call.',
  },
];
type Route = 'REST' | 'GraphQL' | 'Gateway';
function command(route: Route, id: string, windows: boolean) {
  const curl = (windows ? 'curl.exe' : 'curl') + " -sS -i --noproxy '127.0.0.1'";
  const origin = 'http://127.0.0.1:';
  if (route !== 'GraphQL') {
    const prefix = route === 'Gateway' ? '4105/module-catalogue-api' : '4102';
    return (
      curl +
      " -H 'Authorization: Bearer demo-modules' '" +
      origin +
      prefix +
      '/learners/' +
      id +
      "/modules'"
    );
  }
  const body = JSON.stringify({
    query,
    variables: { id },
  });
  const post =
    curl +
    " -H 'Authorization: Bearer demo-reader' -H 'Content-Type: application/json' -H 'X-Channel: LEARNING_PORTAL' ";
  // PowerShell passes JSON on stdin so native command argument parsing cannot strip quotes.
  return (
    (windows
      ? "'" + body + "' | " + post + "--data-binary '@-'"
      : post + "--data-binary '" + body + "'") +
    " '" +
    origin +
    "4100/graphql'"
  );
}

function Snippet({ route, id, windows }: { route: Route; id: string; windows: boolean }) {
  const text = command(route, id, windows);
  const [copy, setCopy] = useState<'Copy' | 'Copied' | 'Select manually'>('Copy');
  async function copyCommand() {
    try {
      await navigator.clipboard.writeText(text);
      setCopy('Copied');
    } catch {
      setCopy('Select manually');
    }
  }
  return (
    <section className="curl-snippet">
      <div>
        <strong>
          <span>{route === 'GraphQL' ? 'POST' : 'GET'}</span>
          {route}
        </strong>
        <button aria-label={'Copy ' + route + ' command'} onClick={() => void copyCommand()}>
          {copy === 'Copied' ? <Check /> : <Copy />}
          <span aria-live="polite">{copy}</span>
        </button>
      </div>
      <pre>
        <code>{text}</code>
      </pre>
    </section>
  );
}

export function HttpLab() {
  const [index, select] = useState(0);
  const [windows, setWindows] = useState(false);
  const current = lookups[index]!;
  return (
    <section className="curl-lab">
      <h1>HTTP with curl and Bruno</h1>
      <p>Ask for the same modules in two ways. Can you spot where the credit value changes name?</p>
      <div className="curl-start">
        <Terminal />
        <div>
          Use <strong>Run both requests</strong> below. REST runs in memory and GraphQL uses{' '}
          {inBrowser ? 'the browser simulation' : 'the local service'}. These requests only read
          fictional data. The demo labels simulate permissions. Never paste real credentials.
        </div>
      </div>
      <div className="curl-panel">
        <h2>1. Choose your experiment</h2>
        <div className="curl-options">
          <label>
            Test case
            <select value={index} onChange={(e) => select(Number(e.target.value))}>
              {lookups.map((item, i) => (
                <option key={item.id} value={i}>
                  {item.id} · {item.title}
                </option>
              ))}
            </select>
          </label>
          <div role="group" aria-label="Terminal">
            <button aria-pressed={!windows} onClick={() => setWindows(false)}>
              macOS / Linux
            </button>
            <button aria-pressed={windows} onClick={() => setWindows(true)}>
              Windows PowerShell
            </button>
          </div>
        </div>
        <p>Predict the HTTP statuses and compare the JSON bodies.</p>
        <Compare key={current.id} id={current.id} />
        <details>
          <summary>Optional commands for a computer running the Node lab</summary>
          <div key={current.id + String(windows)} className="curl-commands">
            <Snippet route="REST" id={current.id} windows={windows} />
            <Snippet route="GraphQL" id={current.id} windows={windows} />
          </div>
          <p>
            The REST address includes the learner ID. GraphQL sends it in <code>variables.id</code>{' '}
            to one endpoint. The <code>-i</code> flag includes headers. The GraphQL command uses
            POST to send a read-only query.
          </p>
        </details>
      </div>
      <div className="curl-panel">
        <h2>2. Predict, compare and retry</h2>
        <p>
          Change the test case above. Predict both status codes and decide whether each response
          will contain a list, an empty list or an error. Run both requests before checking your
          answer.
        </p>
        <details key={current.id}>
          <summary>Reveal expected results for {current.id}</summary>
          <div className="curl-pair">
            <div>
              <small>REST</small>
              <strong>{current.rest}</strong>
            </div>
            <div>
              <small>GraphQL</small>
              <strong>{current.gql}</strong>
            </div>
          </div>
          <p>
            <Terms text={current.why} />
          </p>
        </details>
        <details>
          <summary>Repeat the comparison in Bruno</summary>
          <p>
            Open the collection folders from your local project. Run the individual requests below.
            Check the response and the Tests tab.
          </p>
          <ol>
            <li>
              <code>bruno/local-apis/02-study-modules.bru</code>
              <br />
              Start with learner-001. For other cases, duplicate the request, change its URL and
              adapt the original test for the new result.
            </li>
            <li>
              <code>bruno/local-graphql/{current.file}.bru</code>
              <br />
              {index === 3
                ? 'This request also asks for learner-001. Compare the permitted and denied fields in the same reply.'
                : 'The supplied test checks this case for you.'}
            </li>
          </ol>
        </details>
        <details>
          <summary>Extra challenge · Add the downstream gateway</summary>
          <p>
            In the optional local Node lab, stop the server with Ctrl+C and start{' '}
            <code>npm run dev -- --gateway</code>. Choose learner-001 and compare this response with
            the direct REST request. Port 4105 checks the application label before forwarding to
            port 4102.
          </p>
          <Snippet
            key={current.id + String(windows)}
            route="Gateway"
            id={current.id}
            windows={windows}
          />
          <p>
            Try learner-999. The proxy preserves the HTTP 404 and drops the original REST error
            details. Compare that with the GraphQL field error.
          </p>
        </details>
        <LabLink className="lab-link" href="/learn/tests">
          Turn a prediction into an API test <ArrowRight />
        </LabLink>
      </div>
    </section>
  );
}
