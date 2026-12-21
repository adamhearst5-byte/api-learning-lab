// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { host } from '../tutor/worker';

const origin = 'https://lab.example';
const issuer = 'https://training.cloudflareaccess.com';
const env = {
  ANTHROPIC_API_KEY: 'fictional-test-only',
  OWNER_EMAIL: 'owner@example.com',
  ACCESS_TEAM: 'training',
  ACCESS_AUD: 'a'.repeat(64),
};
const alg = 'RS256';
const keys = await generateKeyPair(alg);
const jwk = { ...(await exportJWK(keys.publicKey)), kid: 'test', alg };
const sign = (changes: Record<string, unknown> = {}, key = keys.privateKey) =>
  new SignJWT({
    iss: issuer,
    aud: [env.ACCESS_AUD],
    email: env.OWNER_EMAIL,
    sub: 'test-owner',
    type: 'app',
    exp: Math.floor(Date.now() / 1000) + 300,
    ...changes,
  })
    .setIssuedAt()
    .setProtectedHeader({ alg, kid: 'test' })
    .sign(key);
function request(token = '', site = origin) {
  return new Request(origin + '/api/tutor', {
    method: 'POST',
    headers: {
      'cf-access-jwt-assertion': token,
      'cf-access-authenticated-user-email': env.OWNER_EMAIL,
      authorization: 'Basic ' + btoa('student:fictional-password-for-testing'),
      'x-api-lab': 'tutor',
      'content-type': 'application/json',
      origin: site,
    },
    body: JSON.stringify({ question: 'What is a correlation ID?', page: '/learn', previous: [] }),
  });
}
function setup() {
  const billing = vi.fn(async () => Response.json({ stop_reason: 'end_turn', content: [] }));
  vi.stubGlobal('fetch', async (url: string) => {
    if (url === issuer + '/cdn-cgi/access/certs') return Response.json({ keys: [jwk] });
    return billing();
  });
  return { worker: host('PRIVATE PAGE'), billing };
}
afterEach(() => vi.unstubAllGlobals());
it('denies missing configuration, unverified email headers and the old password', async () => {
  const { worker, billing } = setup();
  for (const name of Object.keys(env)) {
    expect((await worker.fetch(request(), { ...env, [name]: '' })).status).toBe(503);
  }
  expect((await worker.fetch(request(), env)).status).toBe(401);
  expect((await worker.fetch(new Request(origin), env)).status).toBe(401);
  expect(billing).not.toHaveBeenCalled();
});
it('checks the signed owner and application before billing, even when Access admits another user', async () => {
  const { worker, billing } = setup();
  for (const token of [
    'invalid',
    await sign({ email: 'other@example.com' }),
    await sign({ type: 'org' }),
    await sign({ aud: ['b'.repeat(64)] }),
    await sign({ iss: 'https://other.cloudflareaccess.com' }),
    await sign({ exp: 1 }),
    await sign({ exp: undefined }),
    await sign({ email: undefined }),
    await sign({}, (await generateKeyPair(alg)).privateKey),
  ]) {
    expect((await worker.fetch(request(token), env)).status).toBe(403);
  }
  const token = await sign();
  expect((await worker.fetch(request(token, 'https://other.example'), env)).status).toBe(403);
  expect(billing).not.toHaveBeenCalled();
  const page = await worker.fetch(
    new Request(origin, { headers: { 'cf-access-jwt-assertion': token } }),
    env,
  );
  expect(await page.text()).toBe('PRIVATE PAGE');
  await worker.fetch(request(token), env);
  expect(billing).toHaveBeenCalledTimes(1);
});
it('rejects a private tutor page or provider credentials in the public build', async () => {
  const { checkPublicPage } = await import('../tutor/check-public');
  const page = '<head><meta content="connect-src \'none\'"></head>';
  expect(() => checkPublicPage(page)).not.toThrow();
  for (const bad of [
    page.replace("'none'", "'self'"),
    page.replace('<head>', '<head><meta name="lab-tutor">'),
    page + 'sk-ant-' + 'x'.repeat(24),
    page + 'api.anthropic.com',
  ]) {
    expect(() => checkPublicPage(bad)).toThrow('Unsafe public tutor configuration');
  }
});
