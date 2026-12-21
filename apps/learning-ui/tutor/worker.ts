// This module is bundled only for the private Worker. Pages has no tutor server.
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { createTutor, type Settings } from './answer';

interface Environment extends Settings {
  ACCESS_TEAM?: string;
  ACCESS_AUD?: string;
  OWNER_EMAIL?: string;
}

const deny = (status: number) =>
  new Response(status === 503 ? 'Private tutor is not configured.' : 'Access denied.', {
    status,
    headers: { 'cache-control': 'no-store' },
  });

export function host(html: string) {
  const respond = createTutor();
  // Reuse the library's rotating key cache across requests to the same issuer.
  let cached: { issuer: string; keys: ReturnType<typeof createRemoteJWKSet> } | undefined;
  return {
    async fetch(req: Request, env: Environment) {
      const url = new URL(req.url);
      const team = env.ACCESS_TEAM?.trim();
      const audience = env.ACCESS_AUD?.trim();
      const owner = env.OWNER_EMAIL?.trim().toLowerCase();
      if (
        url.protocol !== 'https:' ||
        !env.ANTHROPIC_API_KEY?.trim() ||
        !team ||
        !/^[a-z0-9][a-z0-9-]{0,62}$/.test(team) ||
        !audience ||
        !/^[a-f0-9]{64}$/.test(audience) ||
        !owner ||
        !/^[^@\s,;*]+@[^@\s,;*]+$/.test(owner)
      )
        return deny(503);

      const token = req.headers.get('cf-access-jwt-assertion');
      if (!token) return deny(401);
      // Neither a raw email header nor the lab's fictional logins grant access.
      const issuer = 'https://' + team + '.cloudflareaccess.com';
      try {
        if (cached?.issuer !== issuer) {
          cached = { issuer, keys: createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer)) };
        }
        const { payload } = await jwtVerify(token, cached.keys, {
          issuer,
          audience,
          algorithms: ['RS256'],
          requiredClaims: ['exp', 'iat', 'sub', 'email'],
        });
        if (
          payload.type !== 'app' ||
          typeof payload.sub !== 'string' ||
          !payload.sub ||
          typeof payload.email !== 'string' ||
          payload.email.toLowerCase() !== owner
        ) {
          return deny(403);
        }
      } catch {
        return deny(403);
      }

      if (url.pathname === '/api/tutor') return respond(req, env);
      if (url.pathname !== '/' || req.method !== 'GET') return new Response(null, { status: 404 });
      return new Response(html, {
        headers: {
          'content-type': 'text/html;charset=utf-8',
          'cache-control': 'private,no-store',
          'content-security-policy': "frame-ancestors 'none'",
          'x-content-type-options': 'nosniff',
        },
      });
    },
  };
}
