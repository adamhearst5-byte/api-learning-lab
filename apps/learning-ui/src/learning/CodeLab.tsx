import { useState } from 'react';
import manifest from '../../../../package.json?raw';
import build from '../../build-web.ts?raw';
import graph from '../operations.graphql?raw';
import routes from '../links.tsx?raw';
import adapter from '../browser/install.ts?raw';
import resolver from '../../../../packages/bff-core/src/services.ts?raw';
import rest from '../../../../packages/fictional-api-core/src/apis/module-catalogue.ts?raw';
import { LabLink, inBrowser, search } from '../links';
import './source-panel.css';

// All files are public, static teaching examples. Search never loads a path.
const files = [
  [
    'package.json',
    manifest,
    '"check"',
    'Read the check script from left to right. Which command stops the build if a test fails?',
  ],
  [
    'apps/learning-ui/src/operations.graphql',
    graph,
    'studyModules',
    'Which fields does the screen request? Find the same operation in your IDE.',
  ],
  [
    'apps/learning-ui/src/browser/install.ts',
    adapter,
    'createContext(services',
    'Find the adviser check. Which requests are stopped before the resolver runs?',
  ],
  [
    'packages/bff-core/src/services.ts',
    resolver,
    'requireAssignment',
    'Find the record check. Who can see learner-002?',
  ],
  [
    'packages/fictional-api-core/src/apis/module-catalogue.ts',
    rest,
    'modulesByLearner',
    'Follow a missing ID through this handler. Why is an empty array different?',
  ],
  [
    'apps/learning-ui/build-web.ts',
    build,
    'inlineDynamicImports',
    'Look at the bundle options. How can one HTML file run with the network off?',
  ],
  [
    'apps/learning-ui/src/links.tsx',
    routes,
    'location.hash',
    'Which part of the link stays in the browser when you refresh?',
  ],
] as const;
export function CodeLab() {
  const [index, choose] = useState(() =>
    new URLSearchParams(search()).get('file') === 'build' ? 5 : 0,
  );
  const [query, set] = useState('');
  const [path, text, target, prompt] = files[index]!;
  const lines = text.split(/\r?\n/);
  const term = (query.trim() || target).toLowerCase();
  const hits = lines.flatMap((l, i) => (l.toLowerCase().includes(term) ? [i] : []));
  const [offset, advance] = useState(0);
  const at = hits[offset] ?? 0;
  const start = Math.max(at - 6, 0);
  return (
    <section className="code-lab">
      <h1>IDE walkthrough</h1>
      <p>
        Read the same files here or open the source ZIP in your editor. Use Ctrl+P or ⌘P in VS Code
        to find a path. No extensions or terminal required.
      </p>
      <label>
        Source file
        <select
          value={index}
          onChange={(e) => {
            choose(Number(e.target.value));
            set('');
            advance(0);
          }}
        >
          {files.map(([file], i) => (
            <option key={file} value={i}>
              {file}
            </option>
          ))}
        </select>
      </label>
      <h2>{prompt}</h2>
      <div className="lab-actions">
        <label>
          Find in file
          <input
            type="search"
            value={query}
            placeholder={target}
            onChange={(e) => {
              set(e.target.value);
              advance(0);
            }}
          />
        </label>
        <button disabled={hits.length < 2} onClick={() => advance((offset + 1) % hits.length)}>
          Next match
        </button>
        <span role="status">{hits.length ? offset + 1 + ' of ' + hits.length : 'No matches'}</span>
      </div>
      <div className="src-content">
        <pre tabIndex={0} aria-label="Source excerpt">
          <code>
            {lines.slice(start, at + 12).map((line, i) => (
              <span key={start + i} className={hits.length && start + i === at ? 'src-key' : ''}>
                <span>{start + i + 1}</span>
                {line}
              </span>
            ))}
          </code>
        </pre>
      </div>
      <div className="lab-actions">
        <a
          className="lab-link"
          href={
            'https://github.com/adamhearst5-byte/api-learning-lab/blob/phase-7a-adviser-identity/' +
            path
          }
          target="_blank"
          rel="noreferrer"
        >
          Full file on GitHub ↗
        </a>
        <LabLink className="lab-link" href="/learn/lesson/trace">
          Trace a request
        </LabLink>
      </div>
      <h2>Try refreshing a deep link</h2>
      <p>
        {inBrowser
          ? 'Open the lesson above and refresh. Everything after # is read by this page. The host only needs to serve the original file.'
          : 'In this development version the server handles deep links. Open the standalone browser edition to try a # link without any server.'}
      </p>
    </section>
  );
}
