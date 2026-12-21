import { LabLink, inBrowser } from '../links';
import { SourcePanel } from './SourcePanel';
import { Terms } from './Terms';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  ChevronDown,
  Clock3,
  Check,
  CheckCircle2,
  CircleDashed,
  Send,
  Network,
  Workflow,
  Bug,
  ShieldCheck,
  RotateCcw,
  Target,
  Lightbulb,
  FlaskConical,
  CodeXml,
  GraduationCap,
  TestTube2,
  BookOpen,
  Flag,
  ExternalLink,
  Compass,
  RefreshCw,
} from 'lucide-react';
import { lessons, type Lesson } from './course';
import { questions, revision, useCourse, type Card, type Progress } from './progress';
import { Experiment } from './LoadExperiment';
import { Summit } from './Summit';
const icons = [Send, Network, Workflow, Bug, ShieldCheck, RotateCcw];
const filters = ['All lessons', 'In progress', 'Completed', 'To review'];
const route = (lesson: Lesson) => '/learn/lesson/' + lesson.id;
const number = (lesson: Lesson) => String(lessons.indexOf(lesson) + 1).padStart(2, '0');
const needsReview = (data: Progress, lesson: Lesson) =>
  questions.some(
    (card) => card.lesson === lesson && (data.results[card.key]?.due ?? Infinity) <= Date.now(),
  );
function suggested(data: Progress) {
  const next =
    lessons.find((l) => l.id === data.last && !data.completed.includes(l.id)) ??
    lessons.find((l) => !data.completed.includes(l.id));
  return next ?? revision(data)[0]!.lesson;
}
function Score() {
  const { completed, results } = useCourse((s) => s.data);
  const percent = Math.round((completed.length / lessons.length) * 100);
  const passed = questions.filter((c) => results[c.key]?.right).length;
  return (
    <section className="study-card study-score">
      <h2>Core progress</h2>
      <div className="study-stats">
        <div
          className="study-ring"
          style={{ background: 'conic-gradient(var(--purple) ' + percent + '%,#edeefa 0)' }}
        >
          <b>{percent}%</b>
        </div>
        <div>
          <div>
            <BookOpen />
            <strong>
              {completed.length} / {lessons.length}
            </strong>{' '}
            lessons
          </div>
          <div>
            <Target />
            <strong>
              {passed} / {questions.length}
            </strong>{' '}
            correct
          </div>
        </div>
      </div>
    </section>
  );
}
function Quiz({
  card,
  mode,
  next,
}: {
  card: Card;
  mode: 'lesson' | 'practice' | 'quick';
  next: () => void;
}) {
  const { question } = card;
  const [choice, pick] = useState<number>();
  const [checked, check] = useState(false);
  const answer = useCourse((s) => s.answer);
  const right = choice === question.correct;
  return (
    <div className="study-quiz">
      <p>
        <Terms text={question.prompt} />
      </p>
      <div className="study-choices" role="group" aria-label="Answer choices">
        {question.choices.map((label, i) => (
          <button
            key={label}
            aria-pressed={choice === i}
            disabled={checked}
            onClick={() => pick(i)}
            className={
              checked && i === question.correct
                ? 'correct'
                : checked && choice === i
                  ? 'incorrect'
                  : ''
            }
          >
            <b>{checked && i === question.correct ? <Check /> : String.fromCharCode(65 + i)}</b>
            {label}
          </button>
        ))}
      </div>
      {checked ? (
        <div aria-live="polite" className="study-feedback">
          <strong>
            {right ? (mode === 'lesson' ? 'Lesson complete!' : 'Correct!') : 'Take another look'}
          </strong>{' '}
          <Terms text={question.explanation} />
          <div className="lab-actions">
            {!right && (
              <button
                onClick={() => {
                  pick(undefined);
                  check(false);
                }}
              >
                Try again
              </button>
            )}
            {(mode !== 'lesson' || right) && (
              <button className="primary" onClick={next}>
                {mode === 'lesson' ? 'Continue' : 'Next question'} <ArrowRight />
              </button>
            )}
          </div>
        </div>
      ) : (
        <button
          className="study-check"
          disabled={choice === undefined}
          onClick={() => {
            answer(card, right, mode === 'lesson');
            check(true);
          }}
        >
          Check answer <ArrowRight />
        </button>
      )}
    </div>
  );
}
function Quick() {
  const data = useCourse((s) => s.data);
  const [card, choose] = useState(() => revision(data)[0]!);
  return (
    <section className="study-card study-quick">
      <h2>
        <Lightbulb />
        Quick practice
      </h2>
      <Quiz
        key={card.key}
        card={card}
        mode="quick"
        next={() => choose(revision(data).find((c) => c.key !== card.key)!)}
      />
    </section>
  );
}

export function Dashboard() {
  const data = useCourse((s) => s.data);
  const lesson = suggested(data);
  const finished = data.completed.length === lessons.length;
  const resume = data.visited.includes(lesson.id);
  const [filter, set] = useState(filters[0]);
  return (
    <>
      <section className="study-hero">
        <Summit />
        <div className="study-copy">
          <div className="study-overline">
            <Flag /> {finished ? 'Foundations complete' : resume ? 'Continue learning' : 'Up next'}
            <span /> Lesson {number(lesson)} of {String(lessons.length).padStart(2, '0')}
          </div>
          <h1>{lesson.title}</h1>
          <p>
            {lesson.id === 'http'
              ? inBrowser
                ? 'Send a query, inspect the response and trace how the browser simulates each API.'
                : 'Send a real request, read the response and see what happens behind the scenes.'
              : lesson.summary}
          </p>
          <div className="lab-actions">
            <LabLink className="lab-cta" href={route(lesson)}>
              {finished ? 'Review lesson' : resume ? 'Resume lesson' : 'Start lesson'}
              <ArrowRight />
            </LabLink>
            <small>
              <Clock3 />
              {lesson.minutes} min
            </small>
          </div>
        </div>
      </section>
      <div className="study-columns">
        <section className="study-path">
          <div className="study-heading">
            <h2>Learning path</h2>
            <label className="study-filter">
              {filter}
              <ChevronDown />
              <select
                aria-label="Filter lessons"
                value={filter}
                onChange={(e) => set(e.target.value)}
              >
                {filters.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="study-card study-list">
            {lessons.map((l, i) => {
              const Icon = icons[i]!;
              const done = data.completed.includes(l.id);
              const started = data.visited.includes(l.id);
              if (
                (filter === filters[1] && (!started || done)) ||
                (filter === filters[2] && !done) ||
                (filter === filters[3] && !needsReview(data, l))
              )
                return null;
              return (
                <LabLink key={l.id} href={route(l)} className={'study-row theme-' + l.id}>
                  <div className="study-tile">
                    <Icon />
                  </div>
                  <div className="study-name">
                    <strong>{l.title}</strong>
                    <small>{l.summary}</small>
                  </div>
                  <div className="study-time">
                    {done ? (
                      <CheckCircle2 aria-label="Completed" />
                    ) : started ? (
                      <CircleDashed aria-label="In progress" />
                    ) : null}
                    {l.minutes} min
                  </div>
                  <ChevronRight />
                </LabLink>
              );
            })}
            <div className="study-empty">
              No lessons in this view yet.{' '}
              <button onClick={() => set(filters[0])}>Show all lessons</button>
            </div>
          </div>
        </section>
        <aside className="study-side">
          <Score />
          <Quick />
        </aside>
      </div>
      <LabLink className="work-intro" href="/learn/workshops">
        <GraduationCap />
        <span>
          <strong>Explore all 18 phases</strong>Choose a workshop on sign-in, testing, deployment or
          the final project.
        </span>
        <ArrowRight />
      </LabLink>
      <div className="study-resources">
        <LabLink href="/learn/debug">
          <Bug />
          Debugging lab
          <ChevronRight />
        </LabLink>
        <LabLink href="/learn/http">
          <CodeXml />
          curl &amp; Bruno
          <ChevronRight />
        </LabLink>
        <LabLink href="/learn/tests">
          <TestTube2 />
          API test bench <ChevronRight />
        </LabLink>
        <LabLink href="/learn/architecture">
          <Compass />
          Architecture explorer <ChevronRight />
        </LabLink>
        <LabLink href="/learn/guide">
          <BookOpen />
          Printable guides <ChevronRight />
        </LabLink>
      </div>
    </>
  );
}

export function LessonPage({ lesson }: { lesson: Lesson }) {
  const { data, visit, run } = useCourse();
  const { id } = lesson;
  useEffect(() => visit(id), [id, visit]);
  const next = lessons[lessons.indexOf(lesson) + 1];
  const ready = data.experiments.includes(id);
  const done = data.completed.includes(id);
  const card = questions.find((c) => c.lesson === lesson)!;
  return (
    <article className="study-lesson">
      <div className="study-crumb">
        <LabLink className="lab-link" href="/learn">
          <ArrowLeft />
          Learning path
        </LabLink>
        <small>
          Lesson {number(lesson)} of {String(lessons.length).padStart(2, '0')} · {lesson.minutes}{' '}
          min
        </small>
        {done && <strong>Completed</strong>}
      </div>
      <h1>{lesson.title}</h1>
      <div className="term-tip">
        Hover over or tap a dotted term to see what it means.{' '}
        <LabLink href="/learn/glossary">Open glossary</LabLink>
      </div>
      <p className="study-lead">
        <Terms text={lesson.concept} />
      </p>
      <div className="study-callout">
        <Lightbulb />
        <div>
          <Terms text={lesson.example} />
        </div>
      </div>
      <h2>
        <FlaskConical />
        Try it yourself
      </h2>
      <p>
        <Terms text={lesson.task} />
      </p>
      <Experiment lessonId={id} onSuccess={() => run(id)} />
      <SourcePanel lessonId={lesson.id} />
      <div className="study-bottom">
        <section className="study-card">
          <h2>
            <Target />
            Lesson challenge
          </h2>
          {ready ? (
            <Quiz
              key={card.key}
              mode="lesson"
              card={card}
              next={() => document.getElementById('study-next')?.click()}
            />
          ) : (
            <p>Finish the experiment above to unlock the question.</p>
          )}
        </section>
        <aside>
          <h2>What to look for</h2>
          <p>
            <Terms text={lesson.inspect} />
          </p>
          <LabLink
            className="lab-link"
            href={
              id === 'trace'
                ? '/learn/architecture'
                : id === 'writes'
                  ? '/portal'
                  : id === 'errors' || id === 'permissions'
                    ? '/learn/tests'
                    : '/learn/playground'
            }
          >
            {id === 'trace'
              ? 'Explore the architecture'
              : id === 'writes'
                ? 'Open sandbox'
                : id === 'errors' || id === 'permissions'
                  ? 'Test the response'
                  : 'Try the playground'}
            <ArrowRight />
          </LabLink>
          <LabLink
            className="lab-link"
            href={
              'https://github.com/adamhearst5-byte/api-learning-lab/blob/phase-7a-adviser-identity/' +
              lesson.source
            }
            target="_blank"
            rel="noreferrer"
          >
            <CodeXml />
            Study the source <ExternalLink />
          </LabLink>
        </aside>
      </div>
      <div className="study-heading">
        <LabLink className="lab-link" href="/learn">
          <ArrowLeft />
          Dashboard
        </LabLink>
        <LabLink id="study-next" className="lab-link" href={next ? route(next) : '/learn/practice'}>
          {next ? 'Lesson ' + number(next) : 'Practise all topics'}
          <ArrowRight />
        </LabLink>
      </div>
    </article>
  );
}

export function Practice() {
  const data = useCourse((s) => s.data);
  const [topic, select] = useState('all');
  const [queue, reset] = useState(() => revision(data));
  const [index, advance] = useState(0);
  const card = queue[index];
  function restart(value: string) {
    select(value);
    advance(0);
    reset(revision(data).filter((c) => value === 'all' || c.lesson.id === value));
  }
  const review = lessons.filter((l) => needsReview(data, l));
  return (
    <>
      <div className="study-title">
        <div>
          <h1>Practice</h1>
          <LabLink className="lab-link" href="/learn/workshops">
            Browse all 18 phases <ArrowRight />
          </LabLink>
          <p>Missed questions come first. Correct answers come back after 1, 3, 7 and 14 days.</p>
        </div>
        <div className="lab-actions">
          <LabLink className="lab-link" href="/learn/http">
            <CodeXml />
            curl &amp; Bruno
          </LabLink>
          <LabLink className="lab-link" href="/learn/debug">
            <Bug />
            Debugging lab
          </LabLink>
          <LabLink className="lab-cta" href="/learn/tests">
            <TestTube2 />
            API test bench
          </LabLink>
        </div>
      </div>
      <div className="study-columns">
        <section className="study-card study-practice">
          <div className="study-heading">
            <h2>
              <Target />
              {card ? 'Question ' + (index + 1) + ' of ' + queue.length : 'Practice complete'}
            </h2>
            <select
              aria-label="Practice topic"
              value={topic}
              onChange={(e) => restart(e.target.value)}
            >
              <option value="all">All topics</option>
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
          </div>
          {card ? (
            <>
              <LabLink className="lab-link" href={route(card.lesson)}>
                <GraduationCap />
                {card.lesson.title} <ArrowRight />
              </LabLink>
              <Quiz
                key={card.key + topic}
                card={card}
                mode="practice"
                next={() => advance(index + 1)}
              />
            </>
          ) : (
            <>
              <p>
                You worked through {queue.length} questions. Revisit a lesson or start another
                round.
              </p>
              <button onClick={() => restart(topic)}>
                <RefreshCw />
                New round
              </button>
            </>
          )}
        </section>
        <aside className="study-side">
          <Score />
          <div className="study-card study-review">
            <h2>Topics to review</h2>
            {review.length ? (
              review.map((l) => (
                <LabLink key={l.id} className="lab-link" href={route(l)}>
                  {l.title}
                  <ArrowRight />
                </LabLink>
              ))
            ) : (
              <p>No reviews due. Pick a topic or test a real response in the API test bench.</p>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
