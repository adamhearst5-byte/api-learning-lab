import { event, isId, type Details, type RecordStep, type Trace } from './event';

interface Entry extends Trace {
  expires: number;
  hops: Map<string, Details>;
}

// The local listeners share this instance. Only an outstanding outbound
// request can admit a gateway or REST event. There is no HTTP write route.
export class TraceCollector {
  private entries = new Map<string, Entry>();
  constructor(
    private now = Date.now,
    private capacity = 100,
    private ttl = 300000,
    private limit = 96,
  ) {}
  private prune() {
    for (const [key, entry] of this.entries)
      if (entry.expires <= this.now()) this.entries.delete(key);
  }
  start(owner: string, id: string, requestId: string) {
    this.prune();
    const key = owner + ':' + id;
    if (!isId(id) || !isId(requestId) || this.entries.has(key)) return;
    if (this.entries.size >= this.capacity) this.entries.delete(this.entries.keys().next().value!);
    const entry: Entry = {
      expires: this.now() + this.ttl,
      events: [],
      truncated: false,
      hops: new Map(),
    };
    this.entries.set(key, entry);
    return this.writer(entry, id, { requestId });
  }
  private writer(entry: Entry, id: string, base: Details): RecordStep {
    return (stage, details) => {
      if (entry.expires <= this.now()) return;
      if (entry.events.length >= this.limit) {
        entry.truncated = true;
        return;
      }
      const item = event(id, stage, { ...base, ...details }, this.now());
      entry.events.push(item);
      const hop = stage === 13 ? item.requestId : stage === 14 ? item.nextRequestId : undefined;
      if (hop)
        entry.hops.set(hop, {
          requestId: hop,
          operation: item.operation,
          attempt: item.attempt,
          target: item.target,
        });
      if (stage === 17 && item.requestId) entry.hops.delete(item.requestId);
      if (stage === 20) entry.hops.clear();
    };
  }
  join(id: string, requestId: string) {
    this.prune();
    for (const entry of this.entries.values()) {
      const base = entry.hops.get(requestId);
      if (base && entry.events[0]?.traceId === id) {
        entry.hops.delete(requestId);
        return this.writer(entry, id, base);
      }
    }
  }
  read(owner: string, id: string): Trace | undefined {
    this.prune();
    const entry = this.entries.get(owner + ':' + id);
    if (entry) return { events: entry.events.slice(), truncated: entry.truncated };
  }
}
