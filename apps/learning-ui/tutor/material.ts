// Build time only. A chat request can never choose a file or read the filesystem.
import { readFile } from 'node:fs/promises';
import { scenarios } from '../src/learning/faults/cases';
const examples: string[][] = [
  [
    'Where Apollo reads the HTTP status',
    'apps/learning-ui/src/client.ts',
    'function record(errors:',
    'Apollo reads the response status from the operation context. Compare it with any GraphQL errors before deciding whether the operation succeeded.',
  ],
  [
    'LearnerOverview query',
    'apps/learning-ui/src/operations.graphql',
    'query LearnerOverview(',
    'The sandbox selects fields for the profile, modules, study progress and support requests in one query.',
  ],
  [
    'Retrying a support request',
    'apps/learning-ui/src/operations.graphql',
    'mutation CreateRequest(',
    'CreateRequest passes the idempotency key separately from the input. Repeat the same action and key, then compare the two returned IDs.',
  ],
  [
    'Record permission check',
    'packages/bff-core/src/services.ts',
    'function requireAssignment(',
    'The BFF checks the selected learner against assignedLearners. A read scope alone is insufficient. A denial at stage 9 stops the downstream call.',
  ],
  [
    'Mapping module credits',
    'packages/bff-core/src/services.ts',
    'function mapModule(',
    'The mapper renames REST properties for GraphQL. Compare credit_value with credits.',
  ],
  [
    'Study Progress integration',
    'packages/bff-core/src/services.ts',
    'async progress(id:',
    'The service checks assignment before reading progress. It checks the returned learner and maps each row.',
  ],
  [
    'Tracing a REST request',
    'packages/bff-core/src/client.ts',
    'const hop =',
    'Each attempt has its own request ID. Compare it with the correlation ID shared across the action.',
  ],
  [
    'Token cache and parallel requests',
    'packages/bff-core/src/tokens.ts',
    'const key = JSON.stringify(',
    'The cache separates audience and scope. A grant close to expiry is renewed. A second caller can share an acquisition that is already running.',
  ],
  [
    'Downstream gateway and HTTP 401',
    'apps/demo-bff/src/gateway.ts',
    'const authorization = req.get(',
    'The optional Node gateway checks the application grant, audience and subject. A failed check returns HTTP 401.',
  ],
  [
    'Missing learner and HTTP 404',
    'packages/fictional-api-core/src/apis/module-catalogue.ts',
    'const modules = deps.store.modulesByLearner.get(',
    'An unknown learner gives a 404. An existing learner with no modules has an empty array. Compare learner-999 with learner-003.',
  ],
  [
    'Browser network simulation',
    'apps/learning-ui/src/browser/install.ts',
    'export function installBrowserLab()',
    'The browser edition handles GraphQL requests inside the tab. Inspect simulated hops in View trace. Use the optional Node edition for real API network traffic.',
  ],
  [
    'Readiness and shutdown',
    'apps/learning-ui/src/learning/ops/model.ts',
    'export function probes(',
    'A draining service can be alive without accepting more requests. Try Hold request and Begin shutdown in Operations.',
  ],
  [
    'PKCE verifier and challenge',
    'apps/learning-ui/src/learning/identity/workshop.ts',
    'async function challenge(',
    'The identity workshop derives the challenge from a temporary verifier. Try exchanging the same authorisation code with a different verifier.',
  ],
];
export async function material() {
  const sources = await Promise.all(
    examples.map(async ([title, file, start, summary]) => {
      if (!file || !start || !title || !summary) throw Error('Incomplete teaching example');
      const lines = (await readFile(new URL('../../../' + file, import.meta.url), 'utf8')).split(
        /\r?\n/,
      );
      const at = lines.findIndex((l) => l.trimStart().startsWith(start));
      if (at < 0) throw Error('Teaching example changed in ' + file);
      const excerpt = lines.slice(at, at + 12).join('\n');
      if (/sk-ant-|PRIVATE KEY|process\.env/i.test(excerpt))
        throw Error('Review teaching excerpt in ' + file);
      return { title, file: file + '#L' + (at + 1), text: summary, excerpt };
    }),
  );
  const faults = scenarios.map(({ title, symptom, explanation, tryNext }) => ({
    title,
    text: [symptom, explanation, tryNext].join(' '),
  }));
  return (
    'export const sources = ' +
    JSON.stringify(sources) +
    ';\nexport const faults = ' +
    JSON.stringify(faults) +
    ';\n'
  );
}
