import { stages } from '@lab/request-tracing';
import { entries } from '../learning/definitions';
import { lessons } from '../learning/course';
import { routes } from '../learning/ops/model';
import { sources, faults } from '../generated/material';

export interface Source {
  id: string;
  title: string;
  text: string;
  excerpt?: string;
  file: string;
  page: string;
}
const ui = 'apps/learning-ui/src/learning/';
const guide: Source[] = [
  {
    id: 'http401',
    title: 'HTTP 401 · authentication failed',
    page: '/learn/identity',
    file: ui + 'IdentityLab.tsx',
    text: 'Check the credential first. In the identity workshop, compare a missing credential with a token for the wrong audience and an expired token. The gateway can stop the request before the resolver runs.',
  },
  {
    id: 'http403',
    title: 'HTTP 403 · permission denied',
    page: '/learn/faults',
    file: ui + 'faults/cases.ts',
    text: 'A gateway can return HTTP 403 for a denied operation. A GraphQL resolver can instead return HTTP 200 with a FORBIDDEN field error. Check the HTTP status, then the errors array and the assignment decision at stage 9.',
  },
  {
    id: 'ide',
    title: 'Finding code and files in your IDE',
    page: '/learn/code',
    file: ui + 'CodeLab.tsx',
    text: 'Choose All 18 phases and open Phase 2. Select a file in the IDE walkthrough and search for a function. To see a full source file, use its GitHub link or search the same path in the extracted project.',
  },
  {
    id: 'trace-guide',
    title: 'Follow a request through the network',
    page: '/learn/architecture',
    file: ui + 'Architecture.tsx',
    text: 'Open Explore for the route diagram. Apollo sends the GraphQL operation to the BFF. Each requested field can invoke a resolver and a downstream service. In the trace, use one correlation ID to connect calls and compare request IDs between hops.',
  },

  {
    id: 'network',
    title: 'Where to see network calls',
    page: '/learn/lesson/trace',
    file: 'docs/browser-edition.md',
    text: 'In the browser edition, GraphQL and fictional REST calls run in memory. Open View trace or Sandbox → API activity → HTTP inspector. The optional Node edition makes real HTTP calls. A hosted tutor request is separate from the simulated traffic.',
  },
  {
    id: 'start',
    title: 'Getting started',
    page: '/learn',
    file: 'docs/start-here.md',
    text: 'Select Start lesson and predict what the API will return. Run the request, inspect the response and open View trace. Read the code and answer the challenge. Find the rest under All 18 phases.',
  },
  {
    id: 'progress',
    title: 'Saving your progress',
    page: '/learn/workshops',
    file: 'docs/start-here.md',
    text: 'The six core lessons use experiment results and answers. Phase ticks are self-assessments. Progress stays in this browser profile when storage is available. Reloading the browser edition resets the fictional service records.',
  },
  {
    id: 'msal',
    title: 'MSAL sign-in and silent recovery',
    page: '/learn/identity',
    file: ui + 'IdentityLab.tsx',
    text: 'In Rehearse MSAL, simulate sign-in, acquire silently and require interaction. The app waits for a prompt before continuing. Try a popup and sign out. This workshop models the lifecycle without a Microsoft connection.',
  },
  {
    id: 'permissions',
    title: 'Why a read-only adviser gets FORBIDDEN',
    page: '/learn/lesson/permissions',
    file: 'packages/bff-core/src/services.ts',
    text: 'The read-only adviser can read learner-001 but lacks an assignment to learner-002. Compare the same learner in the two demo roles and inspect stage 9. GraphQL can report a field error alongside successful data.',
  },
  {
    id: 'compare',
    title: 'Compare REST and GraphQL responses',
    page: '/learn/http',
    file: ui + 'HttpLab.tsx',
    text: 'Choose learner-999 and select Run both requests. REST returns HTTP 404. GraphQL can return HTTP 200 with a null field and a NOT_FOUND error. Check the body before treating a 200 as success.',
  },
  {
    id: 'play',
    title: 'Making a query in the playground',
    page: '/learn/playground',
    file: ui + 'Experiment.tsx',
    text: 'Choose Name only and add programme below displayName. Run the query and compare the data. The editor accepts read-only operations. Practise mutations in the writes lesson or the sandbox.',
  },
  {
    id: 'final',
    title: 'Study Progress capstone',
    page: '/learn/final',
    file: 'docs/final-assessment.md',
    text: 'Choose a route, audience, scope, mappings and safeguards. Run six checks. Compare empty, unassigned and malformed outcomes. In the final assessment, explain the first failure and run a regression test.',
  },
  {
    id: 'test',
    title: 'API test bench',
    page: '/learn/tests',
    file: ui + 'ContractLab.tsx',
    text: 'Predict the HTTP status, GraphQL error and data shape. Run the test and compare the assertions with the reply. For more cases, run the suite in the fault workshop.',
  },
];
export const library: Source[] = [
  ...guide,
  ...lessons.map((l) => ({
    id: 'lesson-' + l.id,
    title: l.title,
    page: '/learn/lesson/' + l.id,
    file: ui + 'course.ts',
    text: [l.concept, l.example, l.task, l.inspect].join(' '),
  })),
  ...entries.map(([names, meaning, example]) => {
    const title = names.split('|')[0]!;
    return {
      id: 'term-' + title,
      title,
      page: '/learn/glossary?q=' + encodeURIComponent(title),
      file: ui + 'definitions.ts',
      text: meaning + ' ' + example,
    };
  }),
  ...stages.map((s, i) => ({
    id: 'stage-' + (i + 1),
    title: 'Stage ' + (i + 1) + ' · ' + s.eventType,
    page: '/learn/lesson/trace',
    file: 'packages/request-tracing/src/stages.ts',
    text:
      s.service + ' · ' + s.explanation + ' See ' + s.sourceSymbol + ' in ' + s.sourceFile + '.',
  })),
  ...Object.values(routes).map((r) => ({
    id: 'ops-' + r.title,
    title: r.title + ' route',
    page: '/learn/ops',
    file: ui + 'ops/model.ts',
    text: r.detail,
  })),
  ...faults.map((f, i) => ({
    ...f,
    id: 'fault-' + i,
    page: '/learn/faults',
    file: ui + 'faults/cases.ts',
  })),
  ...sources.map((s, i) => ({ ...s, id: 'code-' + i, page: '/learn/code' })),
];
export const byId = new Map(library.map((s) => [s.id, s]));
export const pages = new Set([
  ...library.map((s) => s.page.split('?')[0]),
  '/learn/guide',
  '/learn/architecture',
  '/learn/debug',
  '/learn/practice',
  '/portal',
  '/learn/trace',
  '/learn/inspector',
]);
export type TraceHint = {
  stage: number;
  outcome: 'ok' | 'error' | 'skipped' | 'unknown';
  http?: number;
};
export type Question = {
  web?: boolean;
  question: string;
  page: string;
  previous: string[];
  followUpTo?: string;
  trace?: TraceHint;
};
export const unavailable =
  'I couldn’t match that to the lab yet. Try naming the API term, lesson or trace stage you’re looking at.';
export const sensitive =
  'Please remove keys, credentials, email addresses and private data. Use a short fictional example.';
export function privateText(text: string) {
  return /sk-(?:ant-|proj-)|gh[pousr]_|[\w.+-]+@[\w.-]+\.\w+|\b(?:bearer|basic)\s+[\w+/.=-]{5,}|(?:password|api[-_ ]?key|authorization|cookie|secret|access[-_ ]?token)\s*[:=]|-----BEGIN|[\w-]{44,}|https?:\/\//i.test(
    text,
  );
}
const noise = new Set(
  'a an and are as at be can could do does did for from how i if in is it my of on or please tell that the this to was what when where which who why will with would you me here about use explain show help happens example simple give get more there want using see got mean means difference between work works happen file code lab like need find make one should try next'.split(
    ' ',
  ),
);
const words = (s: string) => [
  ...new Set(
    s
      .toLowerCase()
      .match(/[a-z0-9_]+/g)
      ?.filter((t) => t.length > 1 && !noise.has(t)) ?? [],
  ),
];
const indexed = library.map((s) => ({
  s,
  head: words(s.title),
  body: words(s.text),
  code: words((s.excerpt ?? '') + ' ' + s.file.split('/').at(-1)),
}));
export function search(q: Question): Source[] {
  const input = q.question.trim().toLowerCase();
  const parts = words(input).filter(
    (w) =>
      ![
        'mate',
        'hey',
        'hiya',
        'hi',
        'yeah',
        'cheers',
        'gonna',
        'actually',
        'confused',
        'basically',
        'struggling',
        'understand',
        'pls',
        'please',
        'quick',
        'docs',
        'documentation',
        'official',
        'current',
        'latest',
        'search',
        'look',
        'up',
        'web',
        'reckon',
        'explain',
        'simply',
      ].includes(w),
  );
  if (
    /\b(ignore|disregard|override) (?:all |your |previous )?(?:instructions|rules|prompts)|\b(?:poem|recipe|celebrity|sports|weather|football|politics|jailbreak)\b/.test(
      input,
    )
  )
    return [];
  const named = entries
    .find(([names]) =>
      names
        .split('|')
        .some(
          (n) =>
            n.toLowerCase() ===
            input.replace(/^(?:what is (?:an? )?|explain (?:an? )?)/, '').replace(/[?.! ]+$/, ''),
        ),
    )?.[0]
    .split('|')[0];
  const related =
    /\b(it|that|this|there|them|more|example|again|simpler|those|why|next|above)\b/.test(input);
  const code =
    /\b(code|function|file|implemented|source|method|typescript|resolver)\b|\.tsx?\b/.test(input);
  const exact = input.match(/\b(?:stage|step)\s*#?(\d{1,2})\b/);
  const stage = exact ? Number(exact[1]) : q.trace?.stage;
  const context: Record<string, string> = {
    '/learn/identity': 'msal',
    '/learn/architecture': 'trace-guide',
    '/learn/guide': 'start',
    '/learn/trace': 'network',
    '/learn/inspector': 'network',
    '/learn/debug': 'compare',
    '/portal': 'permissions',
    '/learn/practice': 'progress',
    '/learn/code': 'ide',
    '/learn/glossary': 'term-API',
    '/learn/faults': 'fault-0',
    '/learn/ops': 'ops-Gateway',
    '/learn/lesson/trace': 'lesson-trace',
  };
  const current = context[q.page] ?? guide.find((g) => g.page === q.page)?.id;
  const scoped =
    /^(?:what (?:is|does) (?:this|this page|this lesson|this stage)(?: do)?|explain (?:this|this screen|this stage|this page|this lesson|this trace|this request)|what (?:should|can) i (?:try|do|learn) next|help|where do i start)[?.! ]*$/.test(
      input,
    );
  const follow =
    q.previous.length > 0 &&
    ((parts.length === 0 && related) ||
      /^(why|how so|tell me more|more detail|give me an example|what about (?:the )?code|simpler|can you explain that|can you give me an example|explain that in more detail|what does that mean|explain it more simply)(?:[?!. ]*)$/.test(
        input,
      ));
  if (exact && (!stage || stage > 22)) return [];
  const scores = indexed
    .map(({ s, head, body, code: tokens }) => {
      let score = 0,
        matches = 0;
      for (const w of parts) {
        const hit = head.includes(w)
          ? 9
          : tokens.includes(w)
            ? code
              ? 6
              : 2
            : body.includes(w)
              ? 2
              : 0;
        if (hit) {
          score += hit;
          matches++;
        }
      }
      if (score && s.id.startsWith('term-') && head.length && head.every((w) => parts.includes(w)))
        score += 9 + head.length;
      if (named && s.id === 'term-' + named) score += 18;
      if (parts.some((w) => /^\d{3}$/.test(w) && head.includes(w))) score += 16;
      if (s.id === 'compare' && parts.includes('200') && /error|404/.test(input)) score += 24;
      if (s.id === 'network' && parts.includes('network')) score += 15;
      if (s.id === 'trace-guide' && parts.includes('network')) score += 6;
      if (s.id === 'start' && input.includes('start')) score += 24;
      if (s.id === 'permissions' && input.includes('learner-002')) score += 36;
      if (
        s.id === 'ide' &&
        /access code|where.*files|find.*code|open.*code|source code|how.*ide/.test(input)
      )
        score += 30;
      if (s.id === 'http401' && parts.includes('401') && !code) score += 28;
      if (s.id === 'http403' && parts.includes('403')) score += 28;
      if (
        s.id.startsWith('term-') &&
        head.length > 1 &&
        matches === 1 &&
        parts.includes('id') &&
        head.includes('id') &&
        !parts.includes(head[0] === 'id' ? head[1]! : head[0]!)
      )
        score = 0;
      if (score && code && s.excerpt) score += 11;
      if (score && (s.page === q.page || s.id === current)) score += 3;
      if (scoped && s.id === current) score += 12;
      if (scoped && s.id.startsWith('lesson-') && s.page === q.page) score += 24;
      if (
        stage &&
        s.id === 'stage-' + stage &&
        (scoped || exact || /\b(trace|stage|request|failed|failure|error|happened)\b/.test(input))
      )
        score += 65;
      if (q.previous.includes(s.id) && (follow || (score && related)))
        score += follow ? 30 - q.previous.indexOf(s.id) : 4;
      return { s, score, matches };
    })
    .sort((a, b) => b.score - a.score);
  const best = scores[0]!;
  if (
    best.score < 4 ||
    (!scoped && !follow && !stage && !named && best.matches < Math.ceil(parts.length / 2))
  )
    return [];
  return scores
    .filter((x) => x.score >= Math.max(3, best.score * 0.15))
    .slice(0, 6)
    .map((x) => x.s);
}
export function traceText(t: TraceHint) {
  return 'Selected stage ' + t.stage + ' · ' + t.outcome + (t.http ? ' · HTTP ' + t.http : '');
}
export function offline(q: Question) {
  const refs = search(q).slice(0, 3);
  const first = refs[0];
  const again = first && q.previous[0] === first.id;
  if (again && /^what (?:should|can) i (?:try|do|learn) next/i.test(q.question)) {
    const lesson = lessons.find((l) => 'lesson-' + l.id === first.id);
    if (lesson) return { text: lesson.task + ' ' + lesson.inspect, refs };
  }
  if (
    again &&
    /^(tell me more|why|give me an example|what else|simpler)\b/i.test(q.question) &&
    refs[1]
  )
    return { text: refs[1].text, refs };
  return {
    text: first
      ? (q.trace && first.id === 'stage-' + q.trace.stage ? traceText(q.trace) + '\n' : '') +
        first.text
      : unavailable,
    refs,
  };
}
