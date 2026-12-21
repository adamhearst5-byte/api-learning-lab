import { useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import { Bell, ChevronRight, Inbox, Plus, ArrowUpRight, Check, Pencil } from 'lucide-react';
import {
  CloseRequestDocument,
  CreateRequestDocument,
  UpdateRequestDocument,
  EscalateRequestDocument,
  NotificationsDocument,
  LearnerOverviewDocument,
  type RequestInfoFragment as Ticket,
} from './generated/portal';
import { date, Failure, Dialog } from './common';
import { usePortal } from './client';

const categories = ['timetable', 'assessment', 'technical', 'wellbeing-referral', 'other'];

function Events({ ticket }: { ticket: Ticket }) {
  const { data, error, loading, refetch } = useQuery(NotificationsDocument, {
    variables: { requestId: ticket.requestId, learnerId: ticket.learnerId },
    fetchPolicy: 'network-only',
  });
  return (
    <section className="events">
      <strong>
        <Bell /> Notifications
      </strong>
      {error ? (
        <Failure error={error} retry={() => void refetch()} />
      ) : loading ? (
        'Checking notifications…'
      ) : data?.notifications?.length ? (
        data.notifications.map((n) => (
          <div key={n.notificationId}>
            {n.kind === 'closure' ? 'Closure' : 'Escalation'} · {date(n.createdAt)}
          </div>
        ))
      ) : (
        'No notifications yet.'
      )}
    </section>
  );
}

function TicketDialog({ ticket, onClose }: { ticket?: Ticket; onClose: () => void }) {
  const { learner, role } = usePortal();
  const [mode, setMode] = useState<'view' | 'edit' | 'escalate' | 'close' | 'new'>(
    ticket ? 'view' : 'new',
  );
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [create] = useMutation(CreateRequestDocument);
  const [update] = useMutation(UpdateRequestDocument);
  const [escalate] = useMutation(EscalateRequestDocument);
  const [close] = useMutation(CloseRequestDocument);
  const attempt = useRef({ body: '', key: '' });
  const ids = { learnerId: learner, requestId: ticket?.requestId ?? '' };
  const change = (next: typeof mode) => {
    setError(undefined);
    setMode(next);
  };
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || role === 'reader') return;
    setBusy(true);
    setError(undefined);
    const fields = new FormData(e.currentTarget);
    const field = (name: string) => String(fields.get(name) ?? '').trim();
    const content = { summary: field('summary'), details: field('details') };
    try {
      if (mode === 'new') {
        const input = { learnerId: learner, category: field('category'), ...content };
        const body = JSON.stringify(input);
        if (body !== attempt.current.body) attempt.current = { body, key: crypto.randomUUID() };
        await create({
          variables: { input, key: attempt.current.key },
          update(cache, result) {
            const created = result.data?.createSupportRequest;
            if (!created) return;
            cache.updateQuery(
              { query: LearnerOverviewDocument, variables: { id: learner } },
              (prev) => {
                if (
                  !prev?.supportRequests ||
                  prev.supportRequests.some((r) => r.requestId === created.requestId)
                )
                  return prev;
                return { ...prev, supportRequests: [created, ...prev.supportRequests] };
              },
            );
          },
        });
      } else if (mode === 'edit') await update({ variables: { ...ids, input: content } });
      else if (mode === 'escalate')
        await escalate({ variables: { ...ids, reason: field('note') } });
      else if (mode === 'close') await close({ variables: { ...ids, resolution: field('note') } });
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  const title = {
    view: 'Request details',
    new: 'New support request',
    edit: 'Edit request',
    escalate: 'Escalate request',
    close: 'Close request',
  }[mode];
  return (
    <Dialog title={title} onClose={onClose} busy={busy}>
      {ticket && mode === 'view' ? (
        <>
          <div className="meta">
            <span className={'badge ' + ticket.status}>{ticket.status}</span>
            {ticket.requestId} · {ticket.category}
          </div>
          <h3>{ticket.summary}</h3>
          <p>{ticket.details || 'No further details.'}</p>
          {ticket.resolution && (
            <p>
              <strong>Resolution</strong>
              <br />
              {ticket.resolution}
            </p>
          )}
          <small>
            Opened {date(ticket.createdAt)} · {ticket.priority} priority
          </small>
          <Events ticket={ticket} />
          {role === 'adviser' && ticket.status !== 'closed' && (
            <footer>
              <button onClick={() => change('edit')}>
                <Pencil />
                Edit
              </button>
              {ticket.status === 'open' && (
                <button onClick={() => change('escalate')}>
                  <ArrowUpRight />
                  Escalate
                </button>
              )}
              <button className="primary" onClick={() => change('close')}>
                <Check />
                Close request
              </button>
            </footer>
          )}
        </>
      ) : (
        <form onSubmit={submit} key={mode}>
          <p>{ticket?.summary ?? 'For ' + learner + ' · Use fictional information only.'}</p>
          {mode === 'new' && (
            <label>
              Category
              <select name="category">
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          )}
          {mode === 'new' || mode === 'edit' ? (
            <>
              <label>
                Summary
                <input
                  name="summary"
                  required
                  maxLength={120}
                  defaultValue={ticket?.summary}
                  placeholder="What does the learner need help with?"
                />
              </label>
              <label>
                Details
                <textarea name="details" maxLength={2000} rows={4} defaultValue={ticket?.details} />
              </label>
            </>
          ) : (
            <label>
              {mode === 'close' ? 'Resolution' : 'Reason for escalation'}
              <textarea required name="note" maxLength={500} rows={4} />
            </label>
          )}
          {error != null && <Failure error={error} />}
          <footer>
            <button
              type="button"
              disabled={busy}
              onClick={() => (ticket ? change('view') : onClose())}
            >
              Cancel
            </button>
            <button className="primary" disabled={busy}>
              {busy
                ? 'Saving…'
                : mode === 'new'
                  ? 'Create request'
                  : mode === 'edit'
                    ? 'Save changes'
                    : title}
            </button>
          </footer>
        </form>
      )}
    </Dialog>
  );
}

export function Requests({ items }: { items: Ticket[] | null }) {
  const role = usePortal((s) => s.role);
  const [selected, select] = useState<string>();
  return (
    <section className="panel requests">
      <header>
        <h2>
          Support requests <span>{items?.length ?? '–'}</span>
        </h2>
        {role === 'adviser' ? (
          <button className="primary" disabled={!items} onClick={() => select('new')}>
            <Plus />
            New request
          </button>
        ) : (
          <small>Read only</small>
        )}
      </header>
      {items?.length ? (
        items.map((ticket) => (
          <button
            className="row ticket"
            key={ticket.requestId}
            onClick={() => select(ticket.requestId)}
          >
            <span className="ticket-body">
              <span className={'badge ' + ticket.status}>{ticket.status}</span>
              <strong>{ticket.summary}</strong>
              <small>
                {ticket.category} <i>·</i> {date(ticket.createdAt)}
              </small>
            </span>
            <ChevronRight />
          </button>
        ))
      ) : (
        <div className="empty">
          <Inbox />
          {items ? 'No support requests yet.' : 'Requests unavailable.'}
        </div>
      )}
      {selected && (
        <TicketDialog
          ticket={items?.find((r) => r.requestId === selected)}
          onClose={() => select(undefined)}
        />
      )}
    </section>
  );
}
