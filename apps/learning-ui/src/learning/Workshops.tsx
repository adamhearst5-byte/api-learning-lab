import { ArrowUpRight, ChevronRight, CodeXml } from 'lucide-react';
import { LabLink } from '../links';
import { useCourse } from './progress';
const ui = 'apps/learning-ui/src/';
const learn = ui + 'learning/';
const phases = [
  [
    'System boundaries',
    'Trace one click to the catalogue and identify who owns each value.',
    'architecture',
    'docs/phase-1-architecture.md',
  ],
  [
    'Project and checks',
    'Find the check script. Explain why the browser and server can share code.',
    'code',
    'package.json',
  ],
  [
    'REST and HTTP',
    'Compare a missing learner with a learner who has no modules.',
    'http',
    'packages/fictional-api-core/src/apis/module-catalogue.ts',
  ],
  [
    'GraphQL and the BFF',
    'Remove one field and compare the shape of the returned object.',
    'playground',
    'packages/bff-core/src/services.ts',
  ],
  [
    'React and Apollo',
    'Open a module, then find the cached view under API activity.',
    'portal',
    ui + 'Portal.tsx',
  ],
  [
    'Request tracing',
    'Follow a correlation ID across calls. Where do request IDs change?',
    'lesson/trace',
    ui + 'ActivityLog.tsx',
  ],
  [
    'Identity and MSAL',
    'Practise a sign-in, inspect audience checks, then test silent recovery.',
    'identity',
    learn + 'IdentityLab.tsx',
  ],
  [
    'Debugging',
    'Predict the failing boundary before you run a broken request.',
    'debug',
    learn + 'DebugLab.tsx',
  ],
  [
    'Bruno and curl',
    'Run both requests in your browser. Match the inputs to the example commands.',
    'http',
    learn + 'HttpLab.tsx',
  ],
  [
    'Explore the code',
    'Compare the direct and gateway paths. Find the service call in your IDE.',
    'architecture',
    'packages/bff-core/src/client.ts',
  ],
  [
    'Revision',
    'Explain a missed question before trying again. Check the glossary.',
    'practice',
    learn + 'progress.ts',
  ],
  [
    'Contract testing',
    'Check the status and the body, then run the fault workshop regression suite.',
    'tests',
    learn + 'ContractLab.tsx',
  ],
  [
    'Health and logs',
    'Stop a dependency. Compare liveness and readiness. Follow the evidence.',
    'ops',
    learn + 'OpsLab.tsx',
  ],
  [
    'Deployment without Docker',
    'Trace an edge request and test which ports a caller can reach.',
    'ops',
    learn + 'OpsLab.tsx',
  ],
  [
    'Static hosting',
    'Open a lesson, refresh and explain why a fragment route works without a server.',
    'code?file=build',
    'apps/learning-ui/build-web.ts',
  ],
  [
    'Release review',
    'Review access controls and keyboard use. Check the evidence for each decision.',
    'ops',
    learn + 'OpsLab.tsx',
  ],
  [
    'Study Progress capstone',
    'Connect an existing API to a new field and handle the empty state.',
    'final',
    'packages/fictional-api-core/src/apis/study-progress.ts',
  ],
  [
    'Independent assessment',
    'Diagnose a fresh failure, prove the fix and select your revision topics.',
    'final?step=assessment',
    learn + 'FinalLab.tsx',
  ],
] as const;
const github =
  'https://github.com/adamhearst5-byte/api-learning-lab/blob/phase-7a-adviser-identity/';
export function Workshops() {
  const { data, review } = useCourse();
  return (
    <section className="workshops">
      <h1>All 18 phases</h1>
      <p>
        Start with the six guided lessons on the dashboard. Then use this checklist in any order.
        Tick a phase when you can explain the result without hints. These are your own notes,
        separate from lesson scores.
      </p>
      <div className="work-count">
        <progress max={18} value={data.reviewed.length} aria-label="Phases reviewed" />{' '}
        {data.reviewed.length} of 18 reviewed
      </div>
      <div className="work-grid">
        {phases.map(([name, task, path, file], i) => (
          <article key={name}>
            <label>
              <input
                type="checkbox"
                checked={data.reviewed.includes(i + 1)}
                onChange={() => review(i + 1)}
                aria-label={'Reviewed phase ' + (i + 1)}
              />
              Phase {i + 1}
            </label>
            <h2>{name}</h2>
            <p>{task}</p>
            <div className="lab-actions">
              <LabLink className="lab-link" href={path === 'portal' ? '/portal' : '/learn/' + path}>
                Open exercise <ChevronRight />
              </LabLink>
              {i === 7 && (
                <LabLink className="lab-link" href="/learn/faults">
                  More faults <ChevronRight />
                </LabLink>
              )}
              {i === 11 && (
                <LabLink className="lab-link" href="/learn/faults">
                  Fault workshop <ChevronRight />
                </LabLink>
              )}
            </div>
            <a className="work-source" href={github + file} target="_blank" rel="noreferrer">
              <CodeXml />
              {file}
              <ArrowUpRight />
            </a>
          </article>
        ))}
      </div>
    </section>
  );
}
