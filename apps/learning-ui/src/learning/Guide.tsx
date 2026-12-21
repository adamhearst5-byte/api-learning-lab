import { LabLink, inBrowser } from '../links';
import {
  ArrowUpRight,
  BookOpen,
  Compass,
  FlaskConical,
  MousePointerClick,
  Printer,
  Target,
  ListChecks,
} from 'lucide-react';
import './guide.css';

const project = 'github.com/adamhearst5-byte/api-learning-lab';
const branch = 'phase-7a-adviser-identity';
const dashboard = 'http://127.0.0.1:5173/';
const destinations = [
  [
    BookOpen,
    'Dashboard',
    '/learn',
    'Pick any of six lessons, resume the next one or see Core progress.',
  ],
  [
    FlaskConical,
    'Playground',
    '/learn/playground',
    'Edit a GraphQL query and see the response. Try adding a field.',
  ],
  [
    Compass,
    'Explore',
    '/learn/architecture',
    'Follow a request through the diagram. Select a step to see its job.',
  ],
  [
    Target,
    'Practice',
    '/learn/practice',
    'Test yourself on 18 questions and revisit answers you missed.',
  ],
  [
    ListChecks,
    'Practice → API test bench',
    '/learn/tests',
    'Predict the HTTP status, GraphQL code and result shape. Choose Run test to check the reply.',
  ],
  [
    MousePointerClick,
    'Sandbox',
    '/portal',
    'Use the fictional portal. Choose API activity to inspect the calls.',
  ],
] as const;

export function Guide() {
  return (
    <section className="guide">
      <div className="guide-intro">
        <div>
          <h1>How to use API Lab</h1>
          <p>
            Open <strong>Ask tutor</strong> for lesson help, or select{' '}
            <strong>Explain stage</strong> in a trace. Lab notes work offline. Claude needs a
            private host and opt-in.
          </p>
          <p>
            Jump to <LabLink href="/learn/lesson/http">your first lesson</LabLink> or share both
            sheets with a new starter.
          </p>
        </div>
        <button className="primary" onClick={() => window.print()}>
          <Printer aria-hidden="true" />
          Print / Save PDF
        </button>
      </div>
      <div className="guide-pages">
        <section className="guide-sheet">
          <div className="guide-tag">
            API Lab <span>Sheet 1 of 2</span>
          </div>
          <h2>Start learning</h2>
          <p>
            An API lets one program ask another for data or an action. Here you use{' '}
            {inBrowser ? 'in-browser requests' : 'local APIs'} and invented records. The lab uses
            demo roles. No sign-in is required. Tap or hover over dotted terms in the course for
            definitions and examples.
          </p>
          <h3>Set up once</h3>
          {inBrowser ? (
            <ol>
              <li>
                Extract the browser ZIP and open <strong>index.html</strong> in an approved browser.
                No installation, Docker, terminal or account is needed.
              </li>
              <li>
                Queries run inside this tab. The lab simulates network traffic. Use{' '}
                <strong>View trace</strong> to inspect it. Nothing is sent to a workplace API.
              </li>
              <li>
                For extra practice open <LabLink href="/learn/workshops">All 18 phases</LabLink>.
                The identity workshop models MSAL sign-in. The operations lab lets you stop a
                service and test its effect without installing anything.
              </li>
              <li>
                Open the <LabLink href="/learn/code">IDE walkthrough</LabLink> to search selected
                source excerpts. For all files, open the source ZIP in your editor.
              </li>
            </ol>
          ) : (
            <>
              {' '}
              <ol>
                <li>
                  Install <strong>Node.js 24.24.0</strong> with npm from{' '}
                  <LabLink href="https://nodejs.org/">nodejs.org</LabLink>. If you received a ZIP,
                  extract it. Otherwise open the{' '}
                  <LabLink href={'https://' + project + '/tree/' + branch}>
                    course branch on GitHub
                  </LabLink>{' '}
                  and choose <strong>Code → Download ZIP</strong>.
                  <div className="guide-repo">
                    <code>{project}</code>
                    <br />
                    Branch <code>{branch}</code>
                  </div>
                </li>
                <li>
                  Open a terminal in the extracted folder containing <code>package-lock.json</code>.
                  Run these commands one at a time. The first downloads the dependencies.
                  <pre>
                    <code>{'npm ci\nnpm run dev'}</code>
                  </pre>
                </li>
                <li>
                  Leave the terminal running. Open the dashboard at{' '}
                  <LabLink href="/learn">{dashboard}</LabLink>
                </li>
              </ol>
            </>
          )}
          <h3>Make your first request</h3>
          <ol>
            <li>
              Open <LabLink href="/learn/lesson/http">Your first API request</LabLink>. Read the
              example. What information do you expect in the reply?
            </li>
            <li>
              Choose <strong>Run request</strong>. Find the HTTP status and <code>displayName</code>{' '}
              in the response. Look for <strong>200</strong> and{' '}
              <strong>Example Learner One</strong>.
            </li>
            <li>
              Choose <strong>View trace</strong> and select stage 15 to see which service answered.
              Close the trace. Expand <strong>Read the code</strong>, then try the challenge. A
              correct answer after the experiment completes the lesson.
            </li>
          </ol>
          <h3>Change one thing</h3>
          <p>
            In <LabLink href="/learn/playground">Playground</LabLink>, choose{' '}
            <strong>Name only</strong>. Add <code>programme</code> on a new line below{' '}
            <code>displayName</code>. Run it again. Which new value appears? Use fictional data
            only.
          </p>
          <div className="guide-note">
            <strong>Stop and come back</strong>
            <p>
              {inBrowser ? (
                'Close this tab. Reopening the same file resets fictional records.'
              ) : (
                <>
                  Press <kbd>Ctrl</kbd> + <kbd>C</kbd> in the terminal. Next time, run{' '}
                  <code>npm run dev</code> in the same folder. Restarting resets the fictional
                  records.
                </>
              )}
              Your course progress stays in this browser when local storage is available.
            </p>
          </div>
        </section>
        <section className="guide-sheet">
          <div className="guide-tag">
            API Lab <span>Sheet 2 of 2</span>
          </div>
          <h2>Find your way around</h2>
          <div className="guide-map">
            {destinations.map(([Icon, label, path, hint]) => (
              <LabLink key={path} href={path}>
                <Icon aria-hidden="true" />
                <div>
                  <strong>{label}</strong>
                  <span>{hint}</span>
                </div>
                <ArrowUpRight aria-hidden="true" />
              </LabLink>
            ))}
          </div>
          <h3>Try an empty result and an error</h3>
          <p>
            In <strong>Sandbox</strong> you play an adviser. The “learners” are fictional records.
            Pick <code>learner-003</code> to see an empty module list. Then open{' '}
            <strong>API activity → Try a missing learner → First failure</strong>.
          </p>
          <p>
            Find the 404 for <code>learner-999</code> in <strong>HTTP inspector</strong>. Why could
            the browser still receive 200? GraphQL processed the request and included the field
            errors in its reply. In Practice, try the{' '}
            <LabLink href="/learn/debug">debugging lab</LabLink> or compare{' '}
            <LabLink href="/learn/http">curl and Bruno</LabLink>.
          </p>
          <h3>Test a permission</h3>
          <p>
            Open <code>learner-002</code> as <strong>Example Adviser</strong>. Use the demo role
            menu to switch to <strong>Read-only adviser</strong> and select the same record again.
            In <strong>API activity</strong>, inspect stage 9. Which check stopped the request?
            Close the dialog and use <strong>API Lab</strong> to return home.
          </p>
          <h3>Where did my progress go?</h3>
          <p>
            Use the same browser profile and address each time. Private windows can lose progress
            when closed. Clearing site data or resetting in <strong>Progress settings</strong>{' '}
            erases your course history.
          </p>
          <div className="guide-note">
            <strong>If the app won’t start</strong>
            <p>
              {inBrowser ? (
                'Extract the ZIP first. If local pages are restricted, ask IT for an approved static host. Use an up-to-date browser. No work credentials are needed.'
              ) : (
                <>
                  Check <code>node -v</code> and the folder you’re in. If a port is busy, stop any
                  earlier lab with <kbd>Ctrl</kbd> + <kbd>C</kbd>. If a request fails to connect,
                  check that the terminal is still running, then reload the page.
                </>
              )}
            </p>
          </div>
        </section>
      </div>
    </section>
  );
}
