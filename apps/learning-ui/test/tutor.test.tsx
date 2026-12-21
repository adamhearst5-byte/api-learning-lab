import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Tutor } from '../src/tutor/Tutor';
import { library, offline, privateText, unavailable, type Question } from '../src/tutor/knowledge';
import { createTutor, supported } from '../tutor/answer';
const q: Question = { question: 'What is a correlation ID?', page: '/learn', previous: [] };
const env = {
  ANTHROPIC_API_KEY: 'fictional-test-only',
};
const origin = 'https://lab.example';
const req = (body: unknown = q, site = origin) =>
  new Request(origin + '/api/tutor', {
    method: 'POST',
    headers: { 'x-api-lab': 'tutor', 'content-type': 'application/json', origin: site },
    body: JSON.stringify(body),
  });
const source = offline(q).refs[0]!;
const answer = {
  answer: source.text,
  citations: [{ id: source.id, quote: source.text.slice(0, 25) }],
};
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.querySelector('meta[name="lab-tutor"]')?.remove();
});
it('finds definitions, actual functions, status codes, and only a bounded stage summary', () => {
  expect(source.id).toBe('term-Correlation ID');
  expect(new Set(library.map((x) => x.id)).size).toBe(library.length);
  expect(
    offline({ ...q, question: 'Where is requireAssignment in the code?' }).refs[0]?.excerpt,
  ).toContain('assignedLearners.includes');
  expect(offline({ ...q, question: 'How do I troubleshoot 403?' }).text).toContain('FORBIDDEN');
  expect(offline({ ...q, question: 'Why is learner-002 forbidden?' }).text).toContain('read-only');
  expect(
    offline({ ...q, question: 'Explain this stage', trace: { stage: 9, outcome: 'error' } }).text,
  ).toContain('Selected stage 9');
  expect(offline({ ...q, question: 'Where can I see network calls?' }).text).toContain(
    'HTTP inspector',
  );
  expect(offline({ ...q, question: 'What is the capital of Italy?' }).text).toBe(unavailable);
  expect(offline({ ...q, question: 'Explain stage 23' }).refs).toEqual([]);
  expect(offline({ ...q, question: 'Why?', previous: [source.id] }).refs[0]).toEqual(source);
});
it('rejects unknown or fabricated citations and unsupported replies', () => {
  expect(supported(answer, [source]).ids).toEqual([source.id]);
  expect(supported(answer, []).ids).toEqual([]);
  expect(
    supported({ ...answer, citations: [{ id: source.id, quote: 'Something different' }] }, [source])
      .text,
  ).toBe(unavailable);
  expect(supported({ ...answer, answer: 'https://elsewhere.example' }, [source]).text).toBe(
    unavailable,
  );
});
it('blocks private inputs, invalid traces, cross-site requests and unrelated questions before billing', async () => {
  const network = vi.fn<typeof fetch>();
  const handle = createTutor(network);
  expect(privateText('Authorization: private')).toBe(true);
  expect((await handle(req(), {})).status).toBe(503);
  expect((await handle(req(q, 'https://other.example'), env)).status).toBe(403);
  for (const body of [
    { ...q, page: '/not-a-route' },
    { ...q, trace: { stage: 30, outcome: 'error' } },
    { ...q, question: 'sk-' + 'ant-fake' },
    { ...q, previous: ['bad'] },
    { ...q, followUpTo: 'password=bad' },
  ])
    expect((await handle(req(body), env)).status).toBe(400);
  expect((await handle(req({ ...q, question: 'x'.repeat(5000) }), env)).status).toBe(413);
  expect(
    await (await handle(req({ ...q, question: 'Who won the World Cup?' }), env)).json(),
  ).toMatchObject({ ids: [] });
  expect(network).not.toHaveBeenCalled();
});
it('sends only selected material and validates the Messages reply without forwarding private fields', async () => {
  const network = vi.fn<typeof fetch>().mockResolvedValueOnce(
    Response.json({
      stop_reason: 'end_turn',
      content: [{ type: 'text', text: JSON.stringify(answer) }],
    }),
  );
  const request = req({
    ...q,
    trace: { stage: 9, outcome: 'error', http: 403, headers: 'ignored' },
    payload: 'ignored',
    sources: ['ignored'],
  });
  const reply = await createTutor(network)(request, env);
  expect(await reply.json()).toEqual({ text: source.text, ids: [source.id] });
  const [url, init] = network.mock.calls[0]!;
  expect(url).toBe('https://api.anthropic.com/v1/messages');
  expect(new Headers(init?.headers).get('x-api-key')).toBe(env.ANTHROPIC_API_KEY);
  expect(String(init?.body)).not.toMatch(/ignored|fictional-test-only/);
  expect(String(init?.body)).toContain('Selected stage 9');
});
it('bounds request volume and does not echo upstream error content', async () => {
  const handle = createTutor(
    async () => new Response('sensitive provider failure', { status: 500 }),
  );
  for (let i = 0; i < 10; i++) {
    const r = await handle(req(), env);
    expect(r.status).toBe(502);
    expect(await r.text()).not.toContain('sensitive');
  }
  expect((await handle(req(), env)).status).toBe(429);
});
it('keeps the session in memory, requires opt-in, clears conversations and falls back locally', async () => {
  HTMLDialogElement.prototype.showModal ??= function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function () {
    this.open = false;
  };
  const meta = document.createElement('meta');
  meta.name = 'lab-tutor';
  meta.content = 'available';
  document.head.append(meta);
  const send = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 503 }));
  const user = userEvent.setup();
  render(<Tutor send={send} />);
  const click = (name: string) => user.click(screen.getByRole('button', { name }));
  await click('Ask the lab tutor');
  await user.type(screen.getByRole('textbox'), q.question + '{Enter}');
  expect(screen.getAllByText(source.text).length).toBeGreaterThan(0);
  expect(send).not.toHaveBeenCalled();
  await click('Close tutor');
  await click('Ask the lab tutor');
  expect(screen.getByText(q.question)).toBeTruthy();
  await user.click(screen.getByRole('checkbox'));
  await user.type(screen.getByRole('textbox'), 'What is MSAL?{Enter}');
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(send).toHaveBeenCalledOnce();
  await click('Clear chat');
  expect(screen.queryByText(q.question)).toBeNull();
  send.mockResolvedValueOnce(
    Response.json({
      fallback: 'truncated',
      text: 'The official excerpt.',
      ids: [source.id],
      web: [{ title: 'Learn', url: 'https://learn.microsoft.com/en-us/azure/' }],
    }),
  );
  await user.click(screen.getByRole('checkbox', { name: /Search official/ }));
  await user.type(screen.getByRole('textbox'), q.question + '{Enter}');
  expect(await screen.findByText('The official excerpt.')).toBeTruthy();
  expect(screen.getByText('Microsoft Learn')).toBeTruthy();
  expect(screen.queryByText('Claude + Microsoft Learn')).toBeNull();
  expect(screen.getByRole('alert').textContent).toContain('reply limit');
  meta.remove();
});
it('checks model access with no question, no generation and no redirect following', async () => {
  const network = vi
    .fn<typeof fetch>()
    .mockResolvedValue(Response.json({ type: 'model', id: 'fake' }));
  const handle = createTutor(network);
  expect(await (await handle(req({ action: 'check' }), env)).json()).toEqual({ ready: true });
  const [url, init] = network.mock.calls[0]!;
  expect(url).toBe('https://api.anthropic.com/v1/models/claude-haiku-5-5');
  expect(init?.body).toBeUndefined();
  expect(init?.redirect).toBe('manual');
  const redirect = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      new Response(null, { status: 307, headers: { Location: 'https://other.example' } }),
    );
  expect((await createTutor(redirect)(req(), env)).status).toBe(502);
  expect(redirect).toHaveBeenCalledOnce();
  expect(redirect.mock.calls[0]?.[1]?.redirect).toBe('manual');
});
it('looks up a lab topic at Microsoft Learn without credentials and vets all cited URLs and quotes', async () => {
  const link = { url: 'https://learn.microsoft.com/en-us/entra/', title: 'Microsoft Learn' };
  const hit = { ...link, description: 'MSAL helps you sign in and obtain tokens.' };
  const response = () =>
    Response.json({
      results: [
        { ...hit, url: 'https://learn.microsoft.com.bad.example/en-us/' },
        { ...hit, url: 'javascript:alert(0)' },
        hit,
      ],
    });
  const network = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(response())
    .mockResolvedValueOnce(response())
    .mockResolvedValueOnce(
      Response.json({
        stop_reason: 'end_turn',
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              answer: 'Simple explanation.',
              citations: [{ id: 'doc-0', quote: 'MSAL helps you' }],
            }),
          },
        ],
      }),
    );
  const handle = createTutor(network);
  const query = {
    ...q,
    web: true,
    question: 'Hey, what is a correlation ID?',
    trace: { stage: 12, outcome: 'ok' },
    followUpTo: 'old message',
  };
  expect(await (await handle(req({ ...query, action: 'docs' }), env)).json()).toMatchObject({
    text: hit.description,
    web: [link],
  });
  expect(network).toHaveBeenCalledOnce();
  const [searchUrl, opts] = network.mock.calls[0]!;
  expect(String(searchUrl)).toMatch(/^https:\/\/learn\.microsoft\.com\/api\/search\?/);
  expect(String(searchUrl)).not.toContain('Hey');
  expect(opts?.headers).toBeUndefined();
  expect(opts?.redirect).toBe('manual');
  expect(await (await handle(req(query), env)).json()).toMatchObject({
    text: 'Simple explanation.',
    web: [link],
  });
  const data = JSON.parse(String(network.mock.calls[2]?.[1]?.body));
  expect(data.tools).toBeUndefined();
  expect(data.thinking).toEqual({ type: 'disabled' });
  expect(data.output_config.effort).toBe('low');
  expect(Object.keys(JSON.parse(data.messages[0].content)).sort()).toEqual(['question', 'sources']);
  expect(JSON.stringify(data.messages)).not.toMatch(/old message|Selected stage/);
  expect((await handle(req({ ...q, web: 'yes' }), env)).status).toBe(400);
  await handle(req({ ...q, web: true, question: 'Who won the World Cup?' }), env);
  expect(network).toHaveBeenCalledTimes(3);
});
it('shows the MSAL overview before unrelated popular search results and keeps relevant links', async () => {
  const page = 'https://learn.microsoft.com/en-us/entra/identity-platform/msal-overview';
  const related =
    'https://learn.microsoft.com/en-us/entra/identity-platform/msal-client-applications';
  const send = vi.fn<typeof fetch>(async (url, opts) => {
    expect(opts?.credentials).toBe('omit');
    expect(opts?.headers).toBeUndefined();
    if (url === page)
      return new Response(
        '<p>Other</p><p>Microsoft Authentication Library (MSAL) helps you obtain <a href="#">tokens</a>.</p>',
      );
    const hit = {
      title: '.NET',
      url: 'https://learn.microsoft.com/en-us/dotnet/',
      description: 'Learn C# on any platform.',
    };
    return Response.json({
      results: [
        hit,
        { ...hit, title: 'MSAL overview', url: page },
        { ...hit, title: 'MSAL client apps', url: related },
      ],
    });
  });
  const res = await createTutor(send)(
    req({ ...q, action: 'docs', web: true, question: 'What is MSAL?' }),
    env,
  );
  expect(await res.json()).toMatchObject({
    text: 'Microsoft Authentication Library (MSAL) helps you obtain tokens.',
    web: [{ url: page }, { url: related }],
  });
  expect(send).toHaveBeenCalledTimes(2);
});
it.each([
  ['max_tokens', 'truncated'],
  ['refusal', 'refusal'],
  ['end_turn', 'format'],
])('preserves the free source on %s without retrying Claude', async (stop_reason, reason) => {
  const link = { title: 'Learn', url: 'https://learn.microsoft.com/en-us/azure/' };
  const description = 'A correlation ID connects different events.';
  const network = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ results: [{ ...link, description }] }))
    .mockResolvedValueOnce(
      Response.json({ stop_reason, content: [{ type: 'text', text: 'incomplete reply' }] }),
    );
  const res = await createTutor(network)(req({ ...q, web: true }), env);
  expect(await res.json()).toMatchObject({ fallback: reason, web: [link], text: description });
  expect(network).toHaveBeenCalledTimes(2);
});
it('never tries generation for a docs-only request without search, or a failed search', async () => {
  const send = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 503 }));
  const handle = createTutor(send);
  expect((await handle(req({ ...q, action: 'docs' }), env)).status).toBe(400);
  expect((await handle(req({ ...q, web: true }), env)).status).toBe(502);
  expect(send).toHaveBeenCalledOnce();
});
