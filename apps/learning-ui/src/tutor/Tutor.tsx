import { useEffect, useRef, useState } from 'react';
import { Send, Trash2, X, ChevronRight, BookOpen, GraduationCap, Square } from 'lucide-react';
import { currentPath, inBrowser } from '../links';
import { Ask, askEvent } from './Ask';
import {
  byId,
  offline,
  pages,
  privateText,
  traceText,
  sensitive,
  type TraceHint,
  type Source,
  type Question,
} from './knowledge';
import './tutor.css';

interface Turn {
  question: string;
  text: string;
  refs: Source[];
  mode: string;
  web?: { url: string; title: string }[];
}
const reasons: Record<string, string> = {
  limit: 'Request limit reached. Give it a minute.',
  key: 'Anthropic refused the key or its permissions.',
  billing: 'Anthropic reported a billing issue. Check your API credits.',
  model: 'The configured model wasn’t found.',
  truncated: 'Claude reached the reply limit.',
  refusal: 'Claude declined this question.',
  configuration: 'The provider rejected the request settings.',
  format: 'Claude couldn’t return the expected answer format.',
  evidence: 'I couldn’t verify the answer against the sources.',
  search: 'No Microsoft Learn excerpts found. Try a specific term like MSAL or PKCE.',
  provider: 'The provider didn’t return a usable reply. Try Check connection.',
};
async function failure(res: Response) {
  if (res.status === 429) return reasons.limit!;
  if (res.status === 401 || res.status === 403) return 'Please reload and sign in again.';
  const code = await res
    .json()
    .then((x) => x?.reason)
    .catch(() => null);
  return typeof code === 'string' && Object.hasOwn(reasons, code)
    ? reasons[code]!
    : 'Claude is unavailable.';
}
const prompts: Record<string, string[]> = {
  '/learn/identity': ['How does MSAL work?', 'What is PKCE?'],
  '/learn/ops': ['What is readiness?', 'How does the gateway work?'],
  '/learn/code': ['Where is requireAssignment in the code?', 'How are module credits mapped?'],
  '/learn/playground': ['What is a GraphQL query?', 'Why does HTTP 200 include errors?'],
  '/portal': ['Why is learner-002 forbidden?', 'What is an assignment?'],
  '/learn/final': ['What is Study Progress?', 'What is a regression test?'],
};
function Evidence({ source: s, duplicate }: { source: Source; duplicate: boolean }) {
  return (
    <details className="tutor-source">
      <summary>
        <BookOpen />
        {s.title}
        <ChevronRight />
      </summary>
      {!duplicate && <p>{s.text}</p>}
      {s.excerpt && <pre tabIndex={0}>{s.excerpt}</pre>}
      <a
        target="_blank"
        rel="noreferrer"
        href={'https://github.com/adamhearst5-byte/api-learning-lab/blob/main/' + s.file}
      >
        {s.file} ↗
      </a>
    </details>
  );
}
export function Tutor({ send }: { send: typeof fetch }) {
  const [session, open] = useState<{ page: string; trace?: TraceHint }>();
  const [turns, update] = useState<Turn[]>([]);
  const [draft, edit] = useState('');
  const [warning, warn] = useState('');
  const [claude, enable] = useState(false);
  const [web, setWeb] = useState(false);
  const [checking, setChecking] = useState(false);
  const [health, setHealth] = useState('');
  async function checkConnection() {
    if (checking || current.current) return;
    setChecking(true);
    setHealth('');
    try {
      const res = await send('/api/tutor', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-lab': 'tutor' },
        body: JSON.stringify({ action: 'check' }),
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });
      setHealth(
        res.ok && (await res.json()).ready === true
          ? 'Key and model verified. No answer generated.'
          : await failure(res),
      );
    } catch {
      setHealth('Couldn’t check Claude. Reload and sign in again.');
    } finally {
      setChecking(false);
    }
  }
  const [pending, wait] = useState('');
  const current = useRef<AbortController | null>(null);
  const panel = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const available =
    document.querySelector('meta[name="lab-tutor"]')?.getAttribute('content') === 'available' &&
    location.protocol !== 'file:';
  useEffect(() => {
    function start(e: Event) {
      const path = currentPath().replace(/\/$/, '') || '/learn';
      open({
        page: pages.has(path) ? path : '/learn',
        trace: (e as CustomEvent<TraceHint>).detail ?? undefined,
      });
      warn('');
    }
    window.addEventListener(askEvent, start);
    return () => {
      window.removeEventListener(askEvent, start);
      current.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (!session) return;
    const d = panel.current!;
    d.showModal();
    input.current?.focus();
    return () => d.close();
  }, [session]);
  useEffect(() => {
    const div = log.current;
    if (div) div.scrollTop = div.scrollHeight;
  }, [session, turns, pending]);
  function cancel() {
    current.current?.abort();
    current.current = null;
    wait('');
    setWeb(false);
  }
  function close() {
    setWeb(false);
    panel.current?.close();
    open(undefined);
  }
  async function submit(value: string, docsOnly = false) {
    const q = value.trim();
    if (!session || !q || checking || current.current) return;
    if (privateText(q)) {
      warn(sensitive);
      return;
    }
    warn('');
    edit('');
    setHealth('');
    const request: Question = {
      web: docsOnly || (claude && web),
      ...session,
      question: q,
      followUpTo: claude && turns.at(-1)?.mode === 'Claude' ? turns.at(-1)?.question : undefined,
      previous: turns.at(-1)?.refs.map((s) => s.id) ?? [],
    };
    if (web) setWeb(false);
    let answer: Turn = { question: q, ...offline(request), mode: 'Lab notes' };
    if ((claude || docsOnly) && available && answer.refs.length) {
      const controller = new AbortController();
      current.current = controller;
      wait(q);
      try {
        const res = await send('/api/tutor', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-api-lab': 'tutor' },
          body: JSON.stringify(docsOnly ? { ...request, action: 'docs' } : request),
          redirect: 'error',
          cache: 'no-store',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(web ? 60000 : 35000)]),
        });
        if (!res.ok) {
          const message = await failure(res);
          if (controller.signal.aborted) return;
          warn(message + ' Showing local lab notes.');
          update((old) => [...old.slice(-11), answer]);
          return;
        }
        const result = (await res.json()) as {
          text: string;
          ids: string[];
          web?: Turn['web'];
          fallback?: string;
        };
        if (controller.signal.aborted) return;
        if (result.fallback && result.web?.length) {
          const reason = Object.hasOwn(reasons, result.fallback)
            ? reasons[result.fallback]
            : reasons.provider;
          warn(reason + ' Showing the Microsoft Learn excerpt instead.');
        }
        const refs = result.ids.map((id) => byId.get(id)).filter((s): s is Source => !!s);
        if (refs.length !== result.ids.length || typeof result.text !== 'string') throw Error();
        answer = {
          question: q,
          text: result.text,
          refs,
          mode:
            docsOnly || result.fallback
              ? 'Microsoft Learn'
              : result.web?.length
                ? 'Claude + Microsoft Learn'
                : 'Claude',
          web: result.web,
        };
      } catch {
        if (!controller.signal.aborted)
          warn(
            'Couldn’t reach Claude. Check your connection or sign in again. Showing local lab notes.',
          );
      } finally {
        if (current.current === controller) {
          current.current = null;
          wait('');
        }
      }
      if (controller.signal.aborted) return;
    }
    update((old) => [...old.slice(-11), answer]);
    input.current?.focus();
  }
  const trace = session?.trace;
  const ideas = trace
    ? ['Explain this stage', 'What is a correlation ID?']
    : session?.page.startsWith('/learn/lesson/')
      ? ['Explain this lesson', 'What should I try next?']
      : (prompts[session?.page ?? ''] ?? [
          'Where do I start?',
          'Where can I see network calls?',
          'Why does HTTP 200 include errors?',
        ]);
  return (
    <>
      <Ask />
      {session && (
        <dialog
          ref={panel}
          className="tutor"
          aria-labelledby="tutor-title"
          onCancel={(e) => {
            e.preventDefault();
            close();
          }}
        >
          <div className="tutor-head">
            <div className="tutor-emblem">
              <GraduationCap />
            </div>
            <div>
              <h2 id="tutor-title">Lab tutor</h2>
              <small>{trace ? traceText(trace) : 'API Learning Lab only'}</small>
            </div>
            <button
              className="icon"
              aria-label="Clear chat"
              title="Clear chat"
              onClick={() => {
                cancel();
                update([]);
                warn('');
                edit('');
                input.current?.focus();
              }}
            >
              <Trash2 />
            </button>
            <button className="icon" aria-label="Close tutor" onClick={close}>
              <X />
            </button>
          </div>
          <div className="tutor-modes">
            {available ? (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={claude}
                    disabled={!!pending || checking}
                    onChange={(e) => {
                      enable(e.target.checked);
                      setWeb(false);
                      setHealth('');
                    }}
                  />{' '}
                  Ask Claude
                </label>
                {claude && (
                  <>
                    <label>
                      <input
                        type="checkbox"
                        checked={web}
                        disabled={!!pending || checking}
                        onChange={(e) => setWeb(e.target.checked)}
                      />{' '}
                      Search official docs for my next question
                    </label>
                  </>
                )}
                <small>
                  {!claude
                    ? 'Lab notes work offline. Claude uses your API credits.'
                    : web
                      ? 'Searches Microsoft Learn by lab topic. Claude gets your question and public excerpts. Token charges apply.'
                      : 'Anthropic gets this and the last Claude question, page, selected lab excerpts and any stage summary. API usage is billed.'}
                </small>
                {claude && (
                  <button
                    className="tutor-check"
                    type="button"
                    disabled={checking || !!pending}
                    onClick={() => void checkConnection()}
                  >
                    {checking ? 'Checking…' : 'Check connection'}
                  </button>
                )}
                {health && <small role="status">{health}</small>}
                <div>
                  <button
                    className="tutor-check"
                    disabled={!!pending || checking || !draft.trim()}
                    onClick={() => void submit(draft, true)}
                  >
                    Search Microsoft Learn only · no credits
                  </button>
                </div>
              </>
            ) : (
              <details>
                <summary>Local lab notes · How to enable Claude</summary>
                <p>
                  This copy searches lab notes for free. Claude needs a private server. Never enter
                  an API key in chat.
                </p>
                {inBrowser && (
                  <p>
                    Running the lab on this computer?{' '}
                    <a
                      href={'http://127.0.0.1:5173' + session.page}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open in my local lab ↗
                    </a>{' '}
                    Then choose Ask tutor → Ask Claude. Chat and progress stay separate.
                  </p>
                )}
                <a
                  href="https://github.com/adamhearst5-byte/api-learning-lab/blob/main/docs/lab-tutor.md"
                  target="_blank"
                  rel="noreferrer"
                >
                  Open setup guide ↗
                </a>
              </details>
            )}
          </div>
          <div className="tutor-log" ref={log} role="log" aria-label="Tutor conversation">
            {!turns.length && !pending && (
              <div className="tutor-intro">
                <h3>What are you working on?</h3>
                <p>
                  Stuck on a response or a bit of code? Ask away. We’ll work through it together.
                </p>
              </div>
            )}
            {turns.map((t, i) => (
              <div className="tutor-turn" key={i}>
                <p className="tutor-you">{t.question}</p>
                <strong>{t.mode}</strong>
                <p>{t.text}</p>
                {t.web?.map((link) => (
                  <a
                    className="tutor-doc"
                    target="_blank"
                    rel="noreferrer"
                    key={link.url}
                    href={link.url}
                  >
                    {link.title} ↗
                  </a>
                ))}
                {t.web?.length ? <small>Related lab material</small> : null}
                {t.refs.map((s) => (
                  <Evidence key={s.id} source={s} duplicate={t.text.endsWith(s.text)} />
                ))}
              </div>
            ))}
            {pending && (
              <>
                <p className="tutor-you">{pending}</p>
                <p role="status">Checking sources…</p>
              </>
            )}
            {!pending && (
              <div className="tutor-ideas">
                {ideas.map((s) => (
                  <button key={s} onClick={() => void submit(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="tutor-footer">
            {warning && <p role="alert">{warning}</p>}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submit(draft);
              }}
            >
              <textarea
                aria-label="Ask about the lab"
                ref={input}
                rows={2}
                placeholder="Ask about the lab…"
                maxLength={600}
                value={draft}
                onChange={(e) => edit(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void submit(draft);
                  }
                }}
              />
              {pending ? (
                <button key="stop" type="button" aria-label="Stop reply" onClick={cancel}>
                  <Square />
                </button>
              ) : (
                <button
                  key="go"
                  type="submit"
                  className="primary"
                  aria-label="Send question"
                  disabled={!draft.trim()}
                >
                  <Send />
                </button>
              )}
            </form>
            <small>Fictional data only. No keys or work details. Chat clears on reload.</small>
          </div>
        </dialog>
      )}
    </>
  );
}
