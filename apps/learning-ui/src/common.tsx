import { Ask } from './tutor/Ask';
import { Component, useEffect, useRef, type ReactNode } from 'react';
import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { AlertCircle, RefreshCw, X } from 'lucide-react';

export function date(value: string) {
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function Failure({ error, retry }: { error: unknown; retry?: () => void }) {
  const items = CombinedGraphQLErrors.is(error) ? error.errors : [];
  return (
    <div className="failure" role="alert">
      <AlertCircle size={19} />
      <div>
        {items.length
          ? items.map((item, i) => (
              <div key={i}>
                <strong>
                  {item.path?.join('.') ?? 'Request'} · {String(item.extensions?.code ?? 'Error')}
                </strong>{' '}
                {item.message}
                {item.extensions?.retryAfterSeconds != null &&
                  ' Wait ' + String(item.extensions.retryAfterSeconds) + ' seconds.'}
                {item.extensions?.correlationId != null && (
                  <small>Reference {String(item.extensions.correlationId)}</small>
                )}
              </div>
            ))
          : 'Unable to reach the portal. Check the connection and try again.'}
      </div>
      {retry && (
        <button onClick={retry}>
          <RefreshCw />
          Retry
        </button>
      )}
    </div>
  );
}

export class Recovery extends Component<{ children: ReactNode }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? (
      <section className="failure" role="alert">
        This section couldn’t be displayed.
        <button onClick={() => this.setState({ failed: false })}>Try again</button>
      </section>
    ) : (
      this.props.children
    );
  }
}

export function Dialog({
  title,
  onClose,
  children,
  busy = false,
  className,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  busy?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className={className}
      aria-labelledby="dialog-title"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <header>
        <h2 id="dialog-title">{title}</h2>
        <Ask compact />
        <button aria-label="Dismiss" className="icon" disabled={busy} onClick={onClose}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}
