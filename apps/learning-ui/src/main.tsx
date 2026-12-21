import { createRoot } from 'react-dom/client';
import './style.css';
import { LearningApp } from './learning/LearningApp';
import { lazy, Suspense } from 'react';
const Portal = lazy(async () => ({ default: (await import('./Portal')).Portal }));

const sandbox = ['/portal', '/learn/trace', '/learn/inspector'].includes(location.pathname);
if (sandbox) document.title = 'Practice sandbox · API Learning Lab';
createRoot(document.getElementById('root')!).render(
  sandbox ? (
    <Suspense fallback={<p role="status">Opening sandbox…</p>}>
      <Portal />
    </Suspense>
  ) : (
    <LearningApp />
  ),
);
