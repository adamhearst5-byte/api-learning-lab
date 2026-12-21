import { Tutor } from './tutor/Tutor';
import { createRoot } from 'react-dom/client';
import './style.css';
import { LearningApp } from './learning/LearningApp';
import { lazy, Suspense } from 'react';
const Portal = lazy(async () => ({ default: (await import('./Portal')).Portal }));

import { useSyncExternalStore } from 'react';
import { currentPath } from './links';

function subscribe(sync: () => void) {
  window.addEventListener('popstate', sync);
  window.addEventListener('hashchange', sync);
  return () => {
    window.removeEventListener('popstate', sync);
    window.removeEventListener('hashchange', sync);
  };
}
function isSandbox() {
  return ['/portal', '/learn/trace', '/learn/inspector'].includes(currentPath());
}
function App() {
  const sandbox = useSyncExternalStore(subscribe, isSandbox);
  return sandbox ? (
    <Suspense fallback={<p role="status">Opening sandbox…</p>}>
      <Portal />
    </Suspense>
  ) : (
    <LearningApp />
  );
}
export function mount(send: typeof fetch = globalThis.fetch) {
  createRoot(document.getElementById('root')!).render(
    <>
      <App />
      <Tutor send={send} />
    </>,
  );
}
