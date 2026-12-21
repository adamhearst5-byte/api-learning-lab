import type { Plugin } from 'vite';
import { createTutor } from './answer';

export function tutorPlugin(): Plugin {
  const handle = createTutor();
  return {
    name: 'lab-tutor',
    transformIndexHtml() {
      return process.env.ANTHROPIC_API_KEY?.trim()
        ? [{ tag: 'meta', attrs: { name: 'lab-tutor', content: 'available' }, injectTo: 'head' }]
        : [];
    },
    configureServer(server) {
      server.middlewares.use('/api/tutor', async (req, res) => {
        res.setHeader('Cache-Control', 'no-store');
        const origin = 'http://127.0.0.1:5173';
        if (
          req.headers.host !== '127.0.0.1:5173' ||
          req.headers.origin !== origin ||
          req.method !== 'POST'
        ) {
          res.writeHead(403).end();
          return;
        }
        try {
          const chunks: Buffer[] = [];
          let size = 0;
          for await (const chunk of req) {
            size += chunk.length;
            if (size > 4096) {
              res.writeHead(413).end();
              return;
            }
            chunks.push(chunk);
          }
          const headers = new Headers();
          for (const name of ['origin', 'x-api-lab', 'content-type'])
            headers.set(name, String(req.headers[name] ?? ''));
          const ctrl = new AbortController();
          res.on('close', () => ctrl.abort());
          const result = await handle(
            new Request(origin + '/api/tutor', {
              headers,
              method: 'POST',
              body: Buffer.concat(chunks),
              signal: ctrl.signal,
            }),
            process.env,
          );
          res
            .writeHead(result.status, { 'Content-Type': 'application/json' })
            .end(await result.text());
        } catch {
          res.writeHead(400).end();
        }
      });
    },
  };
}
