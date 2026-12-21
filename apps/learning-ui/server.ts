import { tutorPlugin } from './tutor/dev';
import '../demo-bff/src/start';
import { createServer } from 'vite';

const server = await createServer({
  root: import.meta.dirname,
  plugins: [tutorPlugin()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: { '/learning/traces': 'http://127.0.0.1:4100', '/graphql': 'http://127.0.0.1:4100' },
  },
});
await server.listen();
console.log('API Learning Lab at http://127.0.0.1:5173/');
console.log('Setup and navigation guide at http://127.0.0.1:5173/learn/guide');
