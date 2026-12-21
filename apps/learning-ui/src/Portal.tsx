import { LabLink, inBrowser } from './links';
import { event } from '@lab/request-tracing';
import { ActivityLog, openActivity } from './ActivityLog';
import { useMemo, useState, useEffect } from 'react';
import { ApolloProvider, useApolloClient, useMutation, useQuery } from '@apollo/client/react';
import {
  Activity,
  BookOpen,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Clock3,
  CodeXml,
  Globe,
  GraduationCap,
  Layers3,
  Mail,
  Network,
  Play,
  RefreshCw,
  Square,
  UsersRound,
} from 'lucide-react';
import {
  LearnerOverviewDocument,
  OpenSessionDocument,
  CloseSessionDocument,
  AdviserSessionDocument,
  type LearnerOverviewQuery,
} from './generated/portal';
import { recordModuleView, portalClient, usePortal, type Role } from './client';
import { Failure, Recovery, Dialog } from './common';
import { Requests } from './Requests';
import { Campus } from './Campus';
import { StudyProgress } from './StudyProgress';

function Nav() {
  useEffect(() => {
    document.title = 'Practice sandbox · API Learning Lab';
    window.scrollTo?.(0, 0);
  }, []);
  const { role, setRole } = usePortal();
  return (
    <nav aria-label="Portal">
      <div className="lab-return">
        <div className="wrap">
          <LabLink href="/learn">← API Lab</LabLink>{' '}
          <span>
            {inBrowser
              ? 'Browser simulation · Fictional data'
              : 'Practice sandbox · Fictional data'}
          </span>
        </div>
      </div>
      <div className="wrap nav">
        <div className="brand">
          <svg viewBox="0 0 36 34" aria-hidden="true">
            <path fill="#a5a9ff" d="M1 4 16 10V31L1 24Z" />
            <path fill="#7ce5d9" d="M35 4 20 10V31L35 24Z" />
            <path fill="#ffffff" d="m7 0 11 4 11-4v4L18 8 7 4Z" />
          </svg>
          Study Support
        </div>
        <span className="env">Local simulation</span>
        <button className="activity" aria-label="API activity" onClick={openActivity}>
          <Activity />
          API activity
        </button>
        <label className="select account">
          <b>{role === 'reader' ? 'RA' : 'EA'}</b>
          <span>{role === 'reader' ? 'Reader' : 'Adviser'}</span>
          <ChevronDown />
          <select
            aria-label="Demo role"
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
          >
            <option value="adviser">Example Adviser</option>
            <option value="reader">Read-only adviser</option>
          </select>
        </label>
      </div>
    </nav>
  );
}

function Session() {
  const { role, learner, sessions, setSession } = usePortal();
  const id = sessions[learner] ?? '';
  const [open, opening] = useMutation(OpenSessionDocument);
  const [close, closing] = useMutation(CloseSessionDocument);
  const current = useQuery(AdviserSessionDocument, {
    variables: { id },
    skip: !id,
    fetchPolicy: 'network-only',
  });
  if (role === 'reader') return null;
  const busy = opening.loading || closing.loading || current.loading;
  const error = opening.error ?? closing.error ?? current.error;
  async function toggle() {
    try {
      if (id) {
        await close({ variables: { id } });
        setSession(learner, '');
      } else {
        const result = await open({ variables: { id: learner } });
        if (result.data?.openSession) setSession(learner, result.data.openSession.sessionId);
      }
    } catch {
      /* The mutation result supplies the error panel. */
    }
  }
  return (
    <>
      {id && (
        <small className="session-id">
          <Clock3 />
          {id}
        </small>
      )}
      <button onClick={toggle} disabled={busy}>
        {id ? <Square /> : <Play />}
        {id ? 'End session' : 'Start session'}
      </button>
      {error && (
        <Failure error={error} retry={current.error ? () => void current.refetch() : undefined} />
      )}
    </>
  );
}

function Profile({ profile }: { profile: LearnerOverviewQuery['learnerProfile'] }) {
  if (!profile) return <div className="panel empty">Profile unavailable.</div>;
  return (
    <section className="profile">
      <Campus />
      <div className="profile-info">
        <div className="eyebrow">
          <GraduationCap />
          Learner profile
        </div>
        <div className="name">
          <h1>{profile.displayName}</h1>
          <span className={'badge ' + profile.status}>{profile.status}</span>
        </div>
        <div className="programme">
          {profile.programme} <i>·</i> Year {profile.yearOfStudy}
        </div>
        <div className="email">
          <Mail />
          {profile.email}
        </div>
      </div>
    </section>
  );
}

function Modules({ items }: { items: LearnerOverviewQuery['studyModules'] }) {
  const client = useApolloClient();
  const learner = usePortal((s) => s.learner);
  const [filter, setFilter] = useState('all');
  const [selected, choose] = useState<NonNullable<typeof items>[number]>();
  const filtered = items?.filter((item) => filter === 'all' || item.enrolmentStatus === filter);

  return (
    <section className="panel modules">
      <header>
        <h2>
          Study modules <span>{filtered?.length ?? '–'}</span>
        </h2>
        <label className="select filter">
          {filter === 'all' ? 'All statuses' : filter}
          <ChevronDown />
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Filter modules"
          >
            <option value="all">All statuses</option>
            {['enrolled', 'completed', 'withdrawn'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </header>
      {filtered?.length ? (
        filtered.map((item) => {
          const Icon = item.moduleId.includes('-ts-')
            ? CodeXml
            : item.moduleId.includes('-api-')
              ? Network
              : item.moduleId.includes('-web-')
                ? Globe
                : Layers3;
          return (
            <button
              className="row module"
              key={item.moduleId}
              onClick={() => {
                const view = client.readQuery({
                  query: LearnerOverviewDocument,
                  variables: { id: learner },
                });
                const cached = view?.studyModules?.find((row) => row.moduleId === item.moduleId);
                if (cached) recordModuleView();
                choose(cached ?? item);
              }}
            >
              <span className="course-icon">
                <Icon />
              </span>
              <span className="course">
                <strong>{item.title}</strong>
                <small>
                  {item.moduleId.replace('module-', '').toUpperCase()}
                  <i>·</i>
                  {item.credits} credits<i>·</i>
                  <span>{item.delivery}</span>
                </small>
              </span>
              <span className={'badge ' + item.enrolmentStatus}>{item.enrolmentStatus}</span>
              <ChevronRight />
            </button>
          );
        })
      ) : (
        <div className="empty">
          <BookOpen />
          {!items
            ? 'Modules unavailable.'
            : items.length
              ? 'No modules match this filter.'
              : 'No modules for this learner.'}
        </div>
      )}
      {selected && (
        <Dialog title={selected.title} onClose={() => choose(undefined)}>
          <span className={'badge ' + selected.enrolmentStatus}>{selected.enrolmentStatus}</span>
          <dl>
            {Object.entries({
              'Module ID': selected.moduleId,
              Level: selected.level,
              Credits: selected.credits,
              Delivery: selected.delivery,
            }).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </Dialog>
      )}
    </section>
  );
}

function Dashboard() {
  const { learner, select, activity } = usePortal();
  const { loading, error, data, refetch } = useQuery(LearnerOverviewDocument, {
    variables: { id: learner },
    errorPolicy: 'all',
    fetchPolicy: 'cache-and-network',
    nextFetchPolicy: 'cache-first',
  });
  const last = activity[0];
  return (
    <main className="wrap">
      <div className="toolbar">
        <label className="select learner">
          <UsersRound /> Learners <ChevronRight />
          <strong>{learner}</strong>
          <ChevronDown />
          <select
            aria-label="Change learner"
            value={learner}
            onChange={(e) => select(e.target.value)}
          >
            {['learner-001', 'learner-002', 'learner-003'].map((id) => (
              <option key={id}>{id}</option>
            ))}
          </select>
        </label>
        <button
          title="Refresh learner"
          aria-label="Refresh learner"
          className="icon"
          disabled={loading}
          onClick={() => void refetch()}
        >
          <RefreshCw />
        </button>
        <Session />
      </div>
      {error && <Failure error={error} retry={() => void refetch()} />}
      {loading && !data ? (
        <section role="status" className="loading">
          Loading learner…
        </section>
      ) : (
        data && (
          <>
            <Recovery>
              <Profile profile={data.learnerProfile} />
            </Recovery>
            <Recovery>
              <StudyProgress items={data.studyProgress} modules={data.studyModules} />
            </Recovery>
            <div className="columns">
              <Recovery>
                <Modules items={data.studyModules} />
              </Recovery>
              <Recovery>
                <Requests items={data.supportRequests} />
              </Recovery>
            </div>
          </>
        )
      )}
      {last && (
        <button className="latest" onClick={openActivity}>
          <Activity />
          <span>Latest API call</span>
          <code>{last.name}</code>
          <span className={last.errors.length ? 'warning' : 'ok'}>
            {!last.errors.length && <CircleCheck />}
            {last.cached ? 'Cache hit' : (last.errors[0] ?? 'HTTP ' + last.status)}
          </span>
          <small>{last.duration} ms</small>
          <ChevronRight />
        </button>
      )}
    </main>
  );
}

export function Portal() {
  const { role, learner, activity } = usePortal();
  useEffect(() => {
    // Include every call in a batched commit. A React render may cover several fields.
    if (activity.some((a) => a.events.at(-1)?.stage !== 22)) {
      usePortal.setState((state) => ({
        activity: state.activity.map((a) =>
          activity.includes(a) && a.events.at(-1)?.stage !== 22
            ? {
                ...a,
                events: [
                  ...a.events,
                  event(a.id, 22, {
                    operation: a.name,
                    decision: a.events.at(-1)?.safeOutput.decision,
                  }),
                ],
              }
            : a,
        ),
      }));
    }
  }, [activity]);
  const client = useMemo(() => portalClient(role), [role]);
  return (
    <ApolloProvider client={client} key={role}>
      <Nav />
      <Recovery key={learner}>
        <Dashboard />
      </Recovery>
      <ActivityLog />
    </ApolloProvider>
  );
}
