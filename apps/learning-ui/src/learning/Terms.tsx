import { LabLink, search } from '../links';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, Search, X } from 'lucide-react';
import './terms.css';

type Entry = [names: string, meaning: string, example: string];
// Alternate spellings point to one definition. The first name is the glossary heading.
const entries: Entry[] = [
  [
    'MSAL',
    'Microsoft Authentication Library helps an application sign people in and obtain tokens.',
    'The workshop models silent acquisition and a prompt using invented accounts.',
  ],
  [
    'PKCE',
    'Proof Key for Code Exchange ties a sign-in code to a private value kept by the app that started the flow.',
    'In the identity workshop, compare the correct verifier with a different one.',
  ],
  [
    'Verifier',
    'A temporary random value that the client keeps during a PKCE exchange.',
    'The workshop compares a challenge derived from the verifier to the original challenge.',
  ],
  [
    'Issuer',
    'The authority that created a credential.',
    'A token from an unexpected issuer fails the lab check.',
  ],
  [
    'Audience',
    'The recipient a token was issued for.',
    'The catalogue and the BFF have distinct audiences.',
  ],
  [
    'ID token',
    'A token that tells the client about a sign-in.',
    'The lab API expects an access token, so try sending an ID token in the workshop.',
  ],
  [
    'Claim|claims',
    'A statement about an identity, permission or token property.',
    'The audience claim identifies the intended recipient.',
  ],
  [
    'Signature|signatures',
    'Evidence a recipient can check against a trusted key to detect a changed or untrusted message.',
    'Try the invalid signature example and find where the gateway stops the call.',
  ],
  [
    'Docker Compose|Compose',
    'A tool for describing and running several containers together.',
    'The operations exercise simulates how services communicate, without installing Docker.',
  ],
  [
    'Nginx',
    'A web server that can also forward calls to other services.',
    'The operations lab routes incoming traffic through one public entry point.',
  ],
  [
    'Readiness',
    'Whether a service is ready to receive new work.',
    'During shutdown the BFF can finish a pending request after it stops accepting new ones.',
  ],
  [
    'Liveness',
    'Whether the service is still running.',
    'The operations lab can show a live service that is not ready for new requests.',
  ],
  [
    'Stub|stubs',
    'A test replacement that gives a controlled response.',
    'Try the stub route while the simulated catalogue is unavailable.',
  ],
  [
    'Regression test|regression tests',
    'A repeatable check to catch a failure if it comes back.',
    'The fault workshop checks the broken case and its correction.',
  ],
  [
    'IDE',
    'An integrated development environment puts editing, navigation and development tools together.',
    'Open the source folder in your editor and search for a file from the walkthrough.',
  ],
  [
    'JWT',
    'A JSON Web Token carries a set of claims. A signed token still needs checks for its issuer, recipient and validity period.',
    'The workshop uses a simplified signed example so you can inspect decisions without real login data.',
  ],

  [
    'API|APIs',
    'An application programming interface is an agreement about how two pieces of software communicate.',
    'The profile API accepts a learner ID and returns a record.',
  ],
  [
    'Apollo Client|Apollo',
    'A library that sends GraphQL operations and can keep results in a browser cache.',
    'Apollo can show module details from an earlier lookup.',
  ],
  [
    'Application grant|application grants',
    'Permission for an application to call another service using its own identity.',
    'The BFF uses a separate grant to read the module catalogue.',
  ],
  [
    'Array|arrays|list|lists',
    'An ordered collection of values. Square brackets mark its boundaries in JSON.',
    'An empty module list looks like [].',
  ],
  [
    'Assignment|assignments',
    'A link between a fictional adviser and a record they may access.',
    'The reader has access to learner-001 but lacks an assignment for learner-002.',
  ],
  [
    'Authentication',
    'Establishing the identity of the caller.',
    'In this simulation the server recognises an adviser by a demo label.',
  ],
  [
    'Authorisation|authorization',
    'Deciding whether a caller may perform a particular action on a resource.',
    'The BFF checks both read permission and access to the requested learner.',
  ],
  [
    'BFF|backend for frontend|backend-for-frontend',
    'A backend for frontend is a server that gathers and adapts data for a particular user interface.',
    'One overview query lets the BFF combine profile, module and support data.',
  ],
  [
    'Body|request body|response body',
    'The part of an HTTP message carrying the content.',
    'The request body contains the query. The response body contains the returned data or errors.',
  ],
  [
    'Cache|cached',
    'A place to keep a result temporarily so it can be reused.',
    'Opening an already loaded module can avoid another network call.',
  ],
  [
    'Client|clients',
    'The software that sends a request. A server can also act as a client.',
    'The browser calls the BFF. The BFF then acts as a client of the catalogue.',
  ],
  [
    'Contract|contracts|contract test|contract tests',
    'An agreement about the data and behaviour an API promises. A contract test checks those promises.',
    'A test can check that studyModules returns a list when a learner exists.',
  ],
  [
    'Correlation ID|correlation IDs',
    'An identifier that connects the related events in a single operation.',
    'All three service calls for one overview share this ID.',
  ],
  [
    'Demo role|demo roles|role|roles',
    'A fictional account choice that lets you try different permissions without a real sign-in.',
    'The read-only adviser can look up assigned records but cannot create support cases.',
  ],
  [
    'Domain service|domain services',
    'Code that applies the rules of the task the software performs.',
    'The support service checks whether a case is already closed before changing it.',
  ],
  [
    'Downstream',
    'Further along the direction a request travels, towards another service.',
    'From the BFF, the module catalogue is downstream.',
  ],
  [
    'Endpoint|endpoints',
    'A particular address where a client can send an API request.',
    'The portal sends GraphQL operations to /graphql.',
  ],
  [
    'Field|fields',
    'A named piece of data. GraphQL lets you choose the fields to include.',
    'The displayName field contains the name to show on screen.',
  ],
  [
    'FORBIDDEN',
    'A lab error code indicating that a permission check failed.',
    'The reader asks for a profile outside their assignments.',
  ],
  [
    'Gateway|gateways|proxy',
    'A service that receives calls, can apply rules and forwards permitted requests.',
    'The optional gateway checks the BFF’s application grant before forwarding the request.',
  ],
  [
    'GET',
    'An HTTP method for retrieving a resource.',
    'The BFF uses GET to read a profile from the REST service.',
  ],
  [
    'GraphQL',
    'A language for describing the data to read or the change to make through an API.',
    'A query can ask for just displayName and programme.',
  ],
  [
    'Header|headers',
    'A named piece of information sent alongside an HTTP message.',
    'The X-Correlation-ID header connects the request to its trace.',
  ],
  [
    'HTTP',
    'Hypertext Transfer Protocol is the set of rules clients and servers use to exchange requests and responses on the web.',
    'The browser sends POST /graphql and receives an HTTP response.',
  ],
  [
    'HTTP method|HTTP methods',
    'The verb that tells the server how a request should be handled.',
    'The browser uses POST for this lab’s GraphQL operations.',
  ],
  [
    'HTTP status|HTTP status code|status code|status codes|REST status',
    'A number describing the outcome of one HTTP exchange.',
    'The BFF can return 200 with a field error after a REST lookup returns 404.',
  ],
  [
    'Idempotency key|idempotency keys|idempotency',
    'A key that identifies the same intended change across attempts so the server can avoid duplicate effects.',
    'Send the same case and key twice to get the saved result for one case.',
  ],
  [
    'JSON',
    'JavaScript Object Notation is a text format used to exchange structured data.',
    'The object {"credits":20} contains a field named credits and the number 20.',
  ],
  [
    'Mutation|mutations',
    'A GraphQL operation that asks the server to change data.',
    'createSupportRequest adds a fictional case.',
  ],
  [
    'NOT_FOUND',
    'The lab’s error code for a resource that could not be found.',
    'Looking up modules for the missing learner-999 returns this code.',
  ],
  [
    'Null',
    'A value that means there is no value here. Check the errors to find out why.',
    'A failed module lookup can return null. A successful lookup can return an empty list.',
  ],
  [
    'Operation|operations',
    'One complete instruction to a GraphQL server.',
    'LearnerOverview is a query with three top-level fields.',
  ],
  [
    'Parallel',
    'Happening at the same time, so the waiting periods can overlap.',
    'The profile and catalogue calls can both be in progress together.',
  ],
  [
    'POST',
    'An HTTP method for sending content to a server for processing.',
    'In this lab both GraphQL queries and mutations travel by POST.',
  ],
  [
    'Query|queries',
    'A GraphQL operation that asks to read data.',
    'The profile query asks for the selected learner’s name.',
  ],
  [
    'Rate limit|rate limits',
    'A cap on how many requests a service accepts in a period of time.',
    'Exceeding the gateway’s limit produces HTTP 429.',
  ],
  [
    'React',
    'The library used to build this lab’s screens from reusable components.',
    'React updates the experiment panel when an answer arrives.',
  ],
  [
    'Request|requests',
    'A message a client sends to a server asking it to do something.',
    'The playground sends a query to the lab API.',
  ],
  [
    'Request ID|request IDs',
    'An identifier for one HTTP exchange in the trace. The case field requestId separately identifies a support case.',
    'The BFF gives each outgoing call a fresh request ID.',
  ],
  [
    'Resolver|resolvers',
    'A function that supplies the value of a GraphQL field.',
    'The studyModules resolver checks the read scope before calling the service.',
  ],
  [
    'Response|responses',
    'The server’s reply to a request.',
    'The profile response includes a status code and a body containing the name.',
  ],
  [
    'REST',
    'Representational State Transfer is a style of API design that treats things you can access as resources.',
    'GET /learners/learner-001/modules reads a collection from the catalogue.',
  ],
  [
    'Retry|retries',
    'Another attempt to complete an operation.',
    'After a lost reply, reusing the same idempotency key lets the service recognise a repeated create.',
  ],
  [
    'Schema',
    'A description of the operations, fields and types a GraphQL API supports.',
    'The schema says that LearnerProfile has a displayName field.',
  ],
  [
    'Scope|scopes',
    'A named permission for an action. A record may also require its own permission check.',
    'portal.read lets an adviser request assigned profiles.',
  ],
  [
    'Selection set|selection sets',
    'The fields inside a pair of braces in a GraphQL operation.',
    'The selection { displayName programme } asks for two fields.',
  ],
  [
    'Server|servers',
    'Software that listens for requests and sends replies.',
    'The local GraphQL server listens on port 4100.',
  ],
  [
    'Token|tokens|access token|access tokens',
    'A credential that an API can check before granting access. Keep real tokens private.',
    'The local lab uses fictional labels to simulate this step.',
  ],
  [
    'Trace|traces',
    'The recorded sequence of events for an operation across several parts of the system.',
    'Stage 15 shows the REST service’s result when the request reaches it.',
  ],
  [
    'Type|types',
    'A rule describing which values are valid for a piece of data.',
    'GraphQL uses Int for whole numbers such as module credits.',
  ],
  [
    'Variable|variables',
    'An input passed separately to a GraphQL operation so you can reuse the query.',
    'Change the value of $id to look up another profile.',
  ],
  [
    'Bruno',
    'An app for saving and testing API requests in a collection.',
    'Open the local GraphQL collection in Bruno and compare two saved lookups.',
  ],
  [
    'curl',
    'A command-line tool for sending requests from a terminal.',
    'Use curl to see the raw HTTP response from the module catalogue.',
  ],
  [
    'UNAUTHENTICATED',
    'The lab could not recognise a caller for this request.',
    'A request without a demo identity receives HTTP 401 before GraphQL runs.',
  ],
  [
    'BAD_USER_INPUT',
    'An input failed one of the checks for this operation.',
    'The value 001 is too short for a learner ID. Try learner-001.',
  ],
  [
    'GRAPHQL_VALIDATION_FAILED',
    'A GraphQL document does not match the schema.',
    'Requesting fullName on LearnerProfile fails validation because the schema exposes displayName.',
  ],
  [
    'Timeout|timeouts',
    'The caller reached the end of its waiting period before it got a reply.',
    'A write can time out even after the server has saved the change.',
  ],
  [
    'Caller|callers',
    'The person or application making a request.',
    'An adviser uses the portal to ask the BFF for a profile.',
  ],
  [
    'Backend',
    'The software that handles work on the server.',
    'The backend checks access to a profile before looking it up.',
  ],
  [
    'URL|URLs',
    'The address of a resource, including the protocol and the host.',
    'In the browser edition, #/learn takes you to the dashboard.',
  ],
  [
    'Service|services',
    'Software with a specific responsibility that other parts of the system can call.',
    'The module catalogue provides module titles and credits.',
  ],
  [
    'Sandbox',
    'A practice area that uses fictional data.',
    'Create a support case. Reload the standalone file or restart Node to reset the records.',
  ],
  [
    'HTTP exchange|HTTP exchanges',
    'One HTTP request and the response that comes back.',
    'A browser request to the BFF and its reply count as one exchange.',
  ],
];
entries.sort((a, b) => a[0].localeCompare(b[0]));

const byName = new Map<string, Entry>();
for (const entry of entries)
  for (const name of entry[0].split('|')) byName.set(name.toLowerCase(), entry);
const names = [...byName.keys()].sort((a, b) => b.length - a.length);
const words = new RegExp('(?<![/\\w])(?:' + names.join('|') + ')(?!\\w)', 'gi');
function title(entry: Entry) {
  return entry[0].split('|')[0]!;
}

export function Terms({ text }: { text: string }) {
  const used = new Set<Entry>();
  const parts = [];
  let from = 0;
  for (const hit of text.matchAll(words)) {
    const word = hit[0];
    const entry = byName.get(word.toLowerCase())!;
    if (used.has(entry) || (word.toLowerCase() === 'get' && word !== 'GET')) continue;
    used.add(entry);
    parts.push(text.slice(from, hit.index), <Hint key={hit.index} word={word} entry={entry} />);
    from = hit.index + word.length;
  }
  return (
    <>
      {parts}
      {text.slice(from)}
    </>
  );
}

function Hint({ word, entry }: { word: string; entry: Entry }) {
  // A modal makes the rest of the document inert. Keep hints in its focus scope.
  const [host, setHost] = useState<HTMLElement | null>(null);
  const open = host !== null;
  const anchor = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const id = useId();
  function cancel() {
    window.clearTimeout(timer.current);
  }
  function show() {
    cancel();
    document.dispatchEvent(new CustomEvent('lab:hint', { detail: id }));
    setHost(anchor.current?.closest('dialog') ?? document.body);
  }
  function leave() {
    cancel();
    timer.current = window.setTimeout(() => setHost(null), 180);
  }
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useLayoutEffect(() => {
    if (!open) return;
    const box = panel.current!;
    const trigger = anchor.current!;
    function place() {
      const r = trigger.getBoundingClientRect();
      const x = r.left + (r.width - box.offsetWidth) / 2;
      const y =
        r.bottom + 9 + box.offsetHeight > window.innerHeight - 12
          ? r.top - box.offsetHeight - 9
          : r.bottom + 9;
      box.style.left = Math.max(12, Math.min(x, window.innerWidth - 12 - box.offsetWidth)) + 'px';
      box.style.top = Math.max(12, Math.min(y, window.innerHeight - 12 - box.offsetHeight)) + 'px';
    }
    function outside(e: Event) {
      if (e.target instanceof Node && !box.contains(e.target) && !trigger.contains(e.target))
        setHost(null);
    }
    function otherHint(e: Event) {
      if (e instanceof CustomEvent && e.detail !== id) setHost(null);
    }
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (box.contains(document.activeElement)) trigger.focus();
        setHost(null);
      }
    }
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', key);
    document.addEventListener('lab:hint', otherHint);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', key);
      document.removeEventListener('lab:hint', otherHint);
    };
  }, [open, id]);
  return (
    <>
      <button
        type="button"
        className="term-trigger"
        ref={anchor}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-describedby={open ? id + '-text' : undefined}
        onFocus={show}
        onClick={show}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') show();
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') leave();
        }}
        onKeyDown={(e) => {
          if (open && e.key === 'Tab' && !e.shiftKey) {
            e.preventDefault();
            panel.current?.querySelector('a')?.focus();
          }
        }}
      >
        {word}
      </button>
      {open &&
        createPortal(
          <div
            className="term-pop"
            ref={panel}
            id={id}
            onPointerEnter={cancel}
            onPointerLeave={leave}
            onFocus={cancel}
          >
            <strong>{title(entry)}</strong>
            <div id={id + '-text'}>
              {entry[1]}
              <div>{entry[2]}</div>
            </div>
            <LabLink
              target={host.tagName === 'DIALOG' ? '_blank' : undefined}
              rel="noopener"
              href={'/learn/glossary?q=' + encodeURIComponent(title(entry))}
              onKeyDown={(e) => {
                if (e.key === 'Tab') {
                  anchor.current?.focus();
                  setHost(null);
                }
              }}
            >
              Open glossary <ArrowUpRight />
            </LabLink>
          </div>,
          host,
        )}
    </>
  );
}

export function Glossary() {
  const [input, setInput] = useState(() => new URLSearchParams(search()).get('q') ?? '');
  const query = input.trim().toLowerCase();
  const matches = entries.filter((e) => e.join(' ').toLowerCase().includes(query));
  const exact = byName.get(query);
  if (exact) matches.splice(0, matches.length, exact, ...matches.filter((e) => e !== exact));
  return (
    <section className="term-page">
      <h1>API glossary</h1>
      <p>
        Look up a term or search for an example. In lessons, point to a dotted word or tap it for a
        quick explanation.
      </p>
      <label>
        <Search />
        <input
          value={input}
          aria-label="Search glossary"
          placeholder="Search terms and examples"
          onChange={(e) => setInput(e.target.value)}
        />
        {input && (
          <button type="button" aria-label="Clear search" onClick={() => setInput('')}>
            <X />
          </button>
        )}
      </label>
      <p role="status">
        {matches.length
          ? matches.length === 1
            ? '1 term'
            : matches.length + ' terms'
          : 'No matches. Try a shorter word or clear your search.'}
      </p>
      <div className="term-grid">
        {matches.map((entry) => (
          <article key={title(entry)}>
            <h2>{title(entry)}</h2>
            <p>{entry[1]}</p>
            <div>{entry[2]}</div>
          </article>
        ))}
      </div>
    </section>
  );
}
