import { LabLink, currentPath, inBrowser } from '../links';
import mark from '../lab.svg?inline';
import { lazy, Suspense, useEffect, useState, type MouseEvent } from 'react';
import {
  LayoutDashboard,
  FlaskConical,
  Compass,
  Target,
  BookOpen,
  BookA,
  ArrowUpRight,
  Settings2,
  Menu,
  X,
  Trash2,
  HardDrive,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import { Dialog, Recovery } from '../common';
import { lessons } from './course';
import { useCourse } from './progress';
import { Dashboard, LessonPage, Practice } from './Study';
import { Experiment } from './LoadExperiment';
import { Glossary } from './Terms';
import './learning.css';

const tools: Record<string, { title: string; page: string; component: React.ComponentType }> = {
  '/learn/workshops': {
    title: 'All 18 phases',
    page: '/learn/workshops',
    component: lazy(async () => ({ default: (await import('./Workshops')).Workshops })),
  },
  '/learn/identity': {
    title: 'Identity lab',
    page: '/learn/workshops',
    component: lazy(async () => ({ default: (await import('./IdentityLab')).IdentityLab })),
  },
  '/learn/faults': {
    title: 'Fault workshop',
    page: '/learn/workshops',
    component: lazy(async () => ({ default: (await import('./FaultLab')).FaultLab })),
  },
  '/learn/ops': {
    title: 'Operations lab',
    page: '/learn/workshops',
    component: lazy(async () => ({ default: (await import('./OpsLab')).OpsLab })),
  },
  '/learn/final': {
    title: 'Capstone and assessment',
    page: '/learn/workshops',
    component: lazy(async () => ({ default: (await import('./FinalLab')).FinalLab })),
  },
  '/learn/code': {
    title: 'IDE walkthrough',
    page: '/learn/workshops',
    component: lazy(async () => ({ default: (await import('./CodeLab')).CodeLab })),
  },
  '/learn/architecture': {
    title: 'Architecture explorer',
    page: '/learn/architecture',
    component: lazy(async () => ({ default: (await import('./Architecture')).Architecture })),
  },
  '/learn/guide': {
    title: 'How to use',
    page: '/learn/guide',
    component: lazy(async () => ({ default: (await import('./Guide')).Guide })),
  },
  '/learn/http': {
    title: 'HTTP with curl and Bruno',
    page: '/learn/practice',
    component: lazy(async () => ({ default: (await import('./HttpLab')).HttpLab })),
  },
  '/learn/tests': {
    title: 'API test bench',
    page: '/learn/practice',
    component: lazy(async () => ({ default: (await import('./ContractLab')).ContractLab })),
  },
  '/learn/debug': {
    title: 'Debugging lab',
    page: '/learn/practice',
    component: lazy(async () => ({ default: (await import('./DebugLab')).DebugLab })),
  },
  '/learn/glossary': { title: 'Glossary', page: '/learn/glossary', component: Glossary },
};
const links = [
  ['/learn', 'Dashboard', LayoutDashboard],
  ['/learn/playground', 'Playground', FlaskConical],
  ['/learn/architecture', 'Explore', Compass],
  ['/learn/practice', 'Practice', Target],
  ['/learn/guide', 'How to use', BookOpen],
] as const;

function Settings({ close, onReset }: { close: () => void; onReset: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const { data, temporary, reset } = useCourse();
  return (
    <Dialog title="Progress settings" onClose={close}>
      <p>
        <HardDrive />{' '}
        {temporary
          ? 'Your browser blocked storage. Progress will be lost on refresh.'
          : 'Progress is saved in this browser on this device.'}
      </p>
      <p>
        {data.completed.length} lessons completed · {Object.keys(data.results).length} questions
        attempted
      </p>
      <p>
        Your course history belongs to you across both demo roles. Only phase ticks, lesson IDs,
        experiment completion and practice scores and review times are saved. The sandbox resets{' '}
        {inBrowser ? 'when you reload the file.' : 'when the local server restarts.'}
      </p>
      {confirm ? (
        <>
          <p role="alert">
            Clear all phase ticks, lesson progress and practice history in this browser? You cannot
            undo this.
          </p>
          <div className="lab-actions">
            <button onClick={() => setConfirm(false)}>Cancel</button>
            <button
              className="lab-danger"
              onClick={() => {
                reset();
                onReset();
                close();
              }}
            >
              Clear progress
            </button>
          </div>
        </>
      ) : (
        <button onClick={() => setConfirm(true)}>
          <Trash2 />
          Reset progress
        </button>
      )}
    </Dialog>
  );
}

function pagePath() {
  return currentPath().replace(/\/$/, '') || '/learn';
}
export function LearningApp() {
  const [path, change] = useState(pagePath);
  const [menu, toggle] = useState(false);
  const [generation, resetView] = useState(0);
  const [settings, configure] = useState(false);
  const temporary = useCourse((s) => s.temporary);
  const lesson = lessons.find((l) => path === '/learn/lesson/' + l.id);
  const Tool = tools[path]?.component;
  const page = lesson ? '/learn' : (tools[path]?.page ?? path);
  const title =
    lesson?.title ?? tools[path]?.title ?? links.find(([url]) => url === page)?.[1] ?? 'API Lab';
  useEffect(() => {
    const sync = () => {
      change(pagePath());
      toggle(false);
    };
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, []);
  useEffect(() => {
    document.title = title + ' · API Learning Lab';
    document.querySelector('main')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [path, title]);
  function navigate(e: MouseEvent) {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey)
      return;
    const a = (e.target as Element).closest('a');
    if (
      !a ||
      a.target ||
      a.origin !== location.origin ||
      !a.pathname.startsWith('/learn') ||
      a.hash
    )
      return;
    e.preventDefault();
    if (location.pathname + location.search !== a.pathname + a.search)
      history.pushState(null, '', a.pathname + a.search);
    change(pagePath());
    toggle(false);
  }
  return (
    <div className="learning" onClick={navigate}>
      <div className="lab-top">
        <div className="lab-width lab-bar">
          <LabLink className="lab-logo" href="/learn">
            <img src={mark} alt="" />
            API Lab
          </LabLink>
          <nav
            className={'lab-links' + (menu ? ' mobile-open' : '')}
            aria-label="Learning"
            id="lab-links"
          >
            {links.map(([url, label, Icon]) => (
              <LabLink key={url} href={url} aria-current={page === url ? 'page' : undefined}>
                <Icon />
                {label}
              </LabLink>
            ))}
          </nav>
          <div className="lab-space" />
          <LabLink
            className="lab-dictionary"
            href="/learn/glossary"
            aria-label="Glossary"
            title="Glossary"
          >
            <BookA />
          </LabLink>
          <LabLink href="/portal" className="lab-sandbox">
            Sandbox <ArrowUpRight />
          </LabLink>
          <button
            className="icon lab-settings"
            aria-label="Progress settings"
            title="Progress settings"
            onClick={() => {
              toggle(false);
              configure(true);
            }}
          >
            <Settings2 />
          </button>
          <button
            aria-controls="lab-links"
            className="icon lab-menu"
            aria-expanded={menu}
            onClick={() => toggle(!menu)}
            aria-label={menu ? 'Close menu' : 'Open menu'}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {inBrowser && (
        <div className="web-banner">
          <div className="lab-width">
            <strong>Browser simulation</strong> · Fictional data stays in this tab.{' '}
            <LabLink href="/learn/workshops">All 18 phases →</LabLink>
          </div>
        </div>
      )}
      {temporary && (
        <p className="lab-width lab-alert" role="status">
          Browser storage unavailable. Progress lasts until you reload or leave this page.
        </p>
      )}
      <main className="lab-width lab-main" tabIndex={-1}>
        {page === '/learn/workshops' && path !== page && (
          <LabLink
            className="lab-link work-back"
            style={{ marginBottom: 18 }}
            href="/learn/workshops"
          >
            ← All 18 phases
          </LabLink>
        )}
        <Recovery key={path + generation}>
          {lesson ? (
            <LessonPage lesson={lesson} />
          ) : path === '/learn' ? (
            <Dashboard />
          ) : Tool ? (
            <Suspense fallback={<p role="status">Opening {title}…</p>}>
              <Tool />
            </Suspense>
          ) : path === '/learn/practice' ? (
            <Practice />
          ) : path === '/learn/playground' ? (
            <>
              <div className="study-title">
                <div>
                  <h1>GraphQL playground</h1>
                  <p>
                    Experiment with the {inBrowser ? 'in-browser' : 'local'} API. Both demo roles
                    work without a sign-in.
                  </p>
                </div>
                <LabLink className="lab-link" href="/learn/tests">
                  API test bench <ArrowRight />
                </LabLink>
              </div>
              <Experiment />
              <div className="lab-actions lab-under">
                <LabLink className="lab-link" href="/learn/lesson/graphql">
                  Learn how queries work <ArrowRight />
                </LabLink>
                <LabLink className="lab-link" href="/portal">
                  Try a write in the sandbox <ExternalLink />
                </LabLink>
              </div>
            </>
          ) : (
            <>
              <h1>Page unavailable</h1>
              <p>
                <LabLink className="lab-link" href="/learn">
                  Go to the dashboard
                </LabLink>
              </p>
            </>
          )}
        </Recovery>
      </main>
      {settings && (
        <Settings onReset={() => resetView((n) => n + 1)} close={() => configure(false)} />
      )}
    </div>
  );
}
