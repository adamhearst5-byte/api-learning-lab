import { LabLink, search } from '../links';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, Search, X } from 'lucide-react';
import './terms.css';

import { entries, type Entry } from './definitions';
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
