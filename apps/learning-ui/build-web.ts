// Produce one self-contained page. No service worker or local HTTP listener is required.
import { checkPublicPage } from './tutor/check-public';
import { build } from 'vite';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';

const root = import.meta.dirname;
const result = await build({
  root,
  mode: 'browser',
  publicDir: false,
  configFile: false,
  base: './',
  build: {
    write: false,
    license: { fileName: 'notices.md' },
    target: 'es2022',
    cssCodeSplit: false,
    assetsInlineLimit: () => true,
    modulePreload: false,
    rollupOptions: {
      input: resolve(root, 'src/web.ts'),
      output: { format: 'iife', inlineDynamicImports: true },
    },
  },
});
if (!('output' in result)) throw Error('Expected one browser build');
const script = result.output.find((item) => item.type === 'chunk');
const style = result.output.find((item) => item.type === 'asset' && item.fileName.endsWith('.css'));
const license = result.output.find((item) => item.fileName === 'notices.md');
if (!script || license?.type !== 'asset' || style?.type !== 'asset' || result.output.length !== 3)
  throw Error('Unexpected external assets');
const js = script.code.replace(/<\/script/gi, '<\\/script').replace(/\r\n?/g, '\n');
const hash = createHash('sha256').update(js).digest('base64');
const logo = (await readFile(resolve(root, 'src/lab.svg'))).toString('base64');
const notices = [
  license.source,
  ...(await Promise.all(
    ['inter', 'manrope'].map((font) =>
      readFile(resolve(root, '../../node_modules/@fontsource-variable', font, 'LICENSE'), 'utf8'),
    ),
  )),
]
  .join('\n\n')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;');
const html = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<link rel="icon" href="data:image/svg+xml;base64,${logo}">
<title>API Learning Lab · Browser edition</title>
<style>${style.source}</style></head>
<body style="margin:0"><div id="root"><p>Opening API Lab… Use an approved modern browser with JavaScript enabled. If this file is blocked, ask your IT team about an approved static host.</p></div>
<template id="dependency-licences">${notices}</template>
<script>${js}</script></body></html>`;
checkPublicPage(html);
const out = resolve(root, 'dist/browser');
await mkdir(out, { recursive: true });
await writeFile(resolve(out, 'index.html'), html);
console.log('Offline page ready at apps/learning-ui/dist/browser/index.html');
