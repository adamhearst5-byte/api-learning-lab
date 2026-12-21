// The gateway's user token never enters this service. Application grants are
// reusable only for the same downstream audience and scope.
export interface Grant {
  accessToken: string;
  expiresAtMs: number;
}

export type IssueToken = (audience: string, scope: string) => Promise<Grant>;

export function createTokenService(issue: IssueToken, nowMs: () => number) {
  const cached = new Map<string, Grant>();
  const pending = new Map<string, Promise<string>>();

  return async function getToken(
    audience: string,
    scope: string,
    rejected?: string,
    report?: (decision: string) => void,
  ): Promise<string> {
    const key = JSON.stringify([audience, scope]);
    // A late 401 must not evict a newer grant installed by another request.
    if (rejected !== undefined && cached.get(key)?.accessToken === rejected) cached.delete(key);
    const grant = cached.get(key);
    if (grant && grant.expiresAtMs > nowMs() + 5000) {
      report?.('reused');
      return grant.accessToken;
    }
    const existing = pending.get(key);
    if (existing) {
      report?.('shared');
      return existing;
    }
    report?.(rejected !== undefined || grant ? 'renewed' : 'acquired');

    const refresh = issue(audience, scope)
      .then((next) => {
        if (
          !next.accessToken ||
          !Number.isFinite(next.expiresAtMs) ||
          next.expiresAtMs <= nowMs()
        ) {
          throw new Error('Invalid application grant.');
        }
        cached.set(key, next);
        return next.accessToken;
      })
      .finally(() => pending.delete(key));
    pending.set(key, refresh);
    return refresh;
  };
}
