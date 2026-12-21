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
it('allows a single opt-in docs search, without trace, code or prior questions, and requires official citations', async () => {
  const link = { url: 'https://learn.microsoft.com/en-us/entra/', title: 'Microsoft Learn' };
  const ok = (url: string) =>
    Response.json({
      stop_reason: 'end_turn',
      content: [
        { type: 'text', text: 'planning' },
        { type: 'web_search_tool_result', content: [{ type: 'web_search_result' }] },
        {
          type: 'text',
          text: 'Simple explanation.',
          citations: [{ ...link, url, type: 'web_search_result_location' }],
        },
      ],
    });
  const network = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(ok(link.url))
    .mockResolvedValueOnce(ok('https://learn.microsoft.com.bad.example/'))
    .mockResolvedValueOnce(ok('javascript:alert(0)'));
  const handle = createTutor(network);
  const call = () =>
    handle(
      req({
        ...q,
        web: true,
        question: 'Hey, how does MSAL work?',
        trace: { stage: 12, outcome: 'ok' },
        followUpTo: 'old message',
      }),
      env,
    );
  expect(await (await call()).json()).toMatchObject({ text: 'Simple explanation.', web: [link] });
  const data = JSON.parse(String(network.mock.calls[0]?.[1]?.body));
  expect(data.tools[0]).toMatchObject({ name: 'web_search', max_uses: 1 });
  expect(data.output_config).toBeUndefined();
  expect(Object.keys(JSON.parse(data.messages[0].content)).sort()).toEqual(['question', 'topics']);
  expect((await call()).status).toBe(502);
  expect((await call()).status).toBe(502);
  expect((await handle(req({ ...q, web: 'yes' }), env)).status).toBe(400);
  await handle(req({ ...q, web: true, question: 'Who won the World Cup?' }), env);
  expect(network).toHaveBeenCalledTimes(3);
});
