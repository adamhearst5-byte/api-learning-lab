import { create } from 'zustand';
import { lessons } from './course';

export const storageKey = 'api-learning-lab.progress.v1';
export const questions = lessons.flatMap((lesson) =>
  lesson.questions.map((question, index) => ({ lesson, question, key: lesson.id + '-' + index })),
);
export type Card = (typeof questions)[number];

interface Result {
  right: boolean;
  attempts: number;
  streak: number;
  due: number;
}
export interface Progress {
  last?: string;
  reviewed: number[];
  visited: string[];
  experiments: string[];
  completed: string[];
  results: Record<string, Result>;
}
function empty(): Progress {
  return { reviewed: [], visited: [], experiments: [], completed: [], results: {} };
}
const validLesson = (id: unknown): id is string => lessons.some((lesson) => lesson.id === id);
function lessonIds(value: unknown) {
  return Array.isArray(value) ? [...new Set(value.filter(validLesson))] : [];
}

// Read a small allowlist of course identifiers and scores. Never persist drafts,
// API responses, authorisation headers, roles or the sandbox trace history.
export function decode(raw: string | null): Progress {
  const result = empty();
  if (!raw) return result;
  try {
    const saved = JSON.parse(raw);
    result.reviewed = Array.from({ length: 18 }, (_, i) => i + 1).filter(
      (n) => Array.isArray(saved?.reviewed) && saved.reviewed.includes(n),
    );
    result.last = validLesson(saved?.last) ? saved.last : undefined;
    result.visited = lessonIds(saved?.visited);
    result.experiments = lessonIds(saved?.experiments);
    result.completed = lessonIds(saved?.completed).filter((id) => result.experiments.includes(id));
    for (const { key } of questions) {
      const item = saved?.results?.[key];
      if (
        typeof item?.right === 'boolean' &&
        Number.isSafeInteger(item.attempts) &&
        item.attempts > 0 &&
        Number.isSafeInteger(item.streak) &&
        item.streak >= 0 &&
        Number.isSafeInteger(item.due) &&
        item.due >= 0 &&
        item.due < 8640000000000000
      )
        result.results[key] = {
          right: item.right,
          attempts: item.attempts,
          streak: item.streak,
          due: item.due,
        };
    }
  } catch {
    return empty();
  }
  return result;
}
function load() {
  try {
    return { data: decode(localStorage.getItem(storageKey)), temporary: false };
  } catch {
    return { data: empty(), temporary: true };
  }
}
function save(data: Progress) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(data));
    return { data, temporary: false };
  } catch {
    return { data, temporary: true };
  }
}
function add(ids: string[], id: string) {
  return ids.includes(id) ? ids : [...ids, id];
}
export function recordAnswer(data: Progress, key: string, right: boolean, now: number): Progress {
  const previous = data.results[key];
  const streak = right ? (previous?.streak ?? 0) + 1 : 0;
  const delay = right ? [1, 3, 7, 14][Math.min(3, streak - 1)]! * 86400000 : 0;
  return {
    ...data,
    results: {
      ...data.results,
      [key]: { right, streak, attempts: (previous?.attempts ?? 0) + 1, due: now + delay },
    },
  };
}
export function revision(data: Progress, now = Date.now()) {
  // Misses first, then scheduled reviews, unseen questions and future reviews.
  function order(card: Card) {
    const item = data.results[card.key];
    return !item ? 2 : !item.right ? 0 : item.due <= now ? 1 : 3;
  }
  return [...questions].sort(
    (a, b) =>
      order(a) - order(b) || (data.results[a.key]?.due ?? 0) - (data.results[b.key]?.due ?? 0),
  );
}
export const useCourse = create<{
  data: Progress;
  temporary: boolean;
  visit: (id: string) => void;
  run: (id: string) => void;
  answer: (card: Card, right: boolean, lessonCheck: boolean) => void;
  review: (phase: number) => void;
  reset: () => void;
}>((set) => ({
  ...load(),
  visit: (id) => set(({ data }) => save({ ...data, last: id, visited: add(data.visited, id) })),
  run: (id) => set(({ data }) => save({ ...data, experiments: add(data.experiments, id) })),
  answer: (card, right, lessonCheck) =>
    set(({ data }) => {
      const next = recordAnswer(data, card.key, right, Date.now());
      const id = card.lesson.id;
      if (lessonCheck && right && next.experiments.includes(id))
        next.completed = add(next.completed, id);
      return save(next);
    }),
  review: (phase) =>
    set(({ data }) =>
      save({
        ...data,
        reviewed: data.reviewed.includes(phase)
          ? data.reviewed.filter((n) => n !== phase)
          : [...data.reviewed, phase],
      }),
    ),
  reset: () => set(save(empty())),
}));
