// Optional private HTTPS host. The compiled file contains only public course material.
import { createTutor, type Settings } from './answer';
interface Environment extends Settings {
  LAB_PASSWORD?: string;
}
const respond = createTutor();
async function matches(actual: string, expected: string) {
  const digest = async (v: string) =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
  const a = await digest(actual),
    b = await digest(expected);
  return a.reduce((diff, x, i) => diff | (x ^ b[i]!), 0) === 0;
}
export function host(html: string) {
  return {
    async fetch(req: Request, env: Environment) {
      const url = new URL(req.url);
      if (
        url.protocol !== 'https:' ||
        !env.ANTHROPIC_API_KEY?.trim() ||
        !env.LAB_PASSWORD ||
        !/^[!-~]{24,128}$/.test(env.LAB_PASSWORD) ||
        env.LAB_PASSWORD === env.ANTHROPIC_API_KEY
      )
        return new Response('Private tutor is not configured.', { status: 503 });
      if (
        !(await matches(
          req.headers.get('authorization') ?? '',
          'Basic ' + btoa('student:' + env.LAB_PASSWORD),
        ))
      )
        return new Response('Private course', {
          status: 401,
          headers: { 'WWW-Authenticate': 'Basic realm="API Lab"', 'cache-control': 'no-store' },
        });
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
