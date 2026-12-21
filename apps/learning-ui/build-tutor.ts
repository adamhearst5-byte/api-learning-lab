// The downloadable file stays offline. Only this private host opts in to the tutor route.
import { build } from 'vite';
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const root = import.meta.dirname;
const result = await build({
  root,
  configFile: false,
  publicDir: false,
  build: {
    write: false,
    target: 'es2022',
    lib: { entry: resolve(root, 'tutor/entry.ts'), formats: ['es'] },
  },
});
const bundle = Array.isArray(result) ? result[0] : result;
if (
  !bundle ||
  !('output' in bundle) ||
  bundle.output.length !== 1 ||
  bundle.output[0]?.type !== 'chunk'
)
  throw Error('Expected one worker module');
const out = resolve(root, 'dist/tutor');
await mkdir(out, { recursive: true });
await writeFile(resolve(out, 'worker.mjs'), bundle.output[0].code);
