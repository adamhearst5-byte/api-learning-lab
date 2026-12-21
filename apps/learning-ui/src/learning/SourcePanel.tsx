import { ChevronDown, CodeXml, ExternalLink } from 'lucide-react';
import portal from '../client.ts?raw';
import operations from '../operations.graphql?raw';
import client from '../../../../packages/bff-core/src/client.ts?raw';
import services from '../../../../packages/bff-core/src/services.ts?raw';
import catalogue from '../../../../packages/fictional-api-core/src/apis/module-catalogue.ts?raw';
import './source-panel.css';

// Only these reviewed, static imports can supply code. A lesson ID never
// becomes a path, a dynamic import or a request to a file-reading endpoint.
const examples = [
  {
    id: 'http',
    file: 'apps/learning-ui/src/client.ts',
    text: portal,
    start: 'function record(errors:',
    count: 6,
    focus: 'response?.status',
    why: 'Apollo keeps the HTTP response in the operation context. The highlighted line reads its status code. The next line measures how long you waited. Compare both numbers with your result above.',
  },
  {
    id: 'graphql',
    file: 'apps/learning-ui/src/operations.graphql',
    text: operations,
    start: 'query LearnerOverview(',
    count: 9,
    focus: 'displayName',
    why: 'The sandbox asks for several profile fields at once. Find displayName and programme inside learnerProfile. In the playground, try removing programme from a query and watch the response change.',
  },
  {
    id: 'trace',
    file: 'packages/bff-core/src/client.ts',
    text: client,
    start: 'const hop =',
    count: 12,
    focus: 'trace?.(13,',
    why: 'A hop is one HTTP exchange. Stage 13 records the outgoing attempt just before the BFF sends it. Stage 17 records a successful contract check. Find the same request ID at both stages in your trace.',
  },
  {
    id: 'errors',
    file: 'packages/fictional-api-core/src/apis/module-catalogue.ts',
    text: catalogue,
    start: 'const modules = deps.store.modulesByLearner.get(',
    count: 7,
    focus: 'if (!modules)',
    why: 'A missing ID gives the lookup no value, so the handler returns a missing-record error. An empty array still counts as a value in JavaScript. Follow that path down to the HTTP 200 response.',
  },
  {
    id: 'permissions',
    file: 'packages/bff-core/src/services.ts',
    text: services,
    start: 'function requireAssignment(',
    count: 9,
    focus: 'assignedLearners.includes',
    why: 'The read scope permits the operation. This extra check asks whether the requested ID belongs to the adviser’s caseload. If the answer is false, the service records the denial at stage 9 and stops.',
  },
  {
    id: 'writes',
    file: 'apps/learning-ui/src/operations.graphql',
    text: operations,
    start: 'mutation CreateRequest(',
    count: 3,
    focus: 'idempotencyKey:',
    why: 'The sandbox supplies the case details and a separate key. The experiment uses the same key and details on both attempts. Compare the returned request IDs to check that the service recognised the replay.',
  },
];

export function SourcePanel({ lessonId }: { lessonId: string }) {
  const example = examples.find((item) => item.id === lessonId);
  if (!example) return null;
  const lines = example.text.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trimStart().startsWith(example.start));
  const excerpt = lines.slice(start, start + example.count);
  if (start < 0 || !excerpt.some((line) => line.includes(example.focus))) return null;
  const indent = lines[start]!.length - lines[start]!.trimStart().length;
  const href =
    'https://github.com/adamhearst5-byte/api-learning-lab/blob/phase-7a-adviser-identity/' +
    example.file +
    '#L' +
    (start + 1) +
    '-L' +
    (start + excerpt.length);
  return (
    <details className="src-panel" key={lessonId}>
      <summary>
        <CodeXml />
        Read the code
        <ChevronDown />
      </summary>
      <div className="src-content">
        <p>{example.why}</p>
        <a href={href} className="lab-link" target="_blank" rel="noreferrer">
          {example.file}
          <ExternalLink />
        </a>
        <pre tabIndex={0} aria-label="Source excerpt">
          <code>
            {excerpt.map((line, index) => (
              <span className={line.includes(example.focus) ? 'src-key' : undefined} key={index}>
                <span aria-hidden="true">{start + index + 1}</span>
                {line.slice(indent)}
                {'\n'}
              </span>
            ))}
          </code>
        </pre>
      </div>
    </details>
  );
}
