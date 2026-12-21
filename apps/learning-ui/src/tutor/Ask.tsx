import { MessagesSquare } from 'lucide-react';
import type { TraceHint } from './knowledge';

export const askEvent = 'lab:ask-tutor';
export function Ask({ trace, compact = false }: { trace?: TraceHint; compact?: boolean }) {
  return (
    <button
      type="button"
      className={trace ? 'ask-trace' : compact ? 'ask-small' : 'ask-float'}
      aria-haspopup="dialog"
      aria-label={trace ? 'Explain this stage' : 'Ask the lab tutor'}
      title="Ask the lab tutor"
      onClick={() => window.dispatchEvent(new CustomEvent(askEvent, { detail: trace }))}
    >
      <MessagesSquare />
      {!compact && (trace ? 'Explain stage' : 'Ask tutor')}
    </button>
  );
}
