# Private tutor deployment bundle

This branch contains the server module for manual deployment in the Cloudflare Workers dashboard. Source revision [dda13d7](https://github.com/adamhearst5-byte/api-learning-lab/tree/dda13d7eed41377c64885132bd8f434c8ec577a7). See the [tutor setup](https://github.com/adamhearst5-byte/api-learning-lab/blob/main/docs/lab-tutor.md). This branch does not publish the GitHub Pages site.

Run `npm ci` and `npm run build:tutor` on the source revision to rebuild. The module here is `apps/learning-ui/dist/tutor/worker.mjs` renamed to `worker.js`. Use the raw file contents to replace the example script in the Worker editor. Keep owner configuration and credentials in the Worker's runtime secrets. Never add them to this file or repository.

SHA-256 of worker.js • 09c1be78805d89729ba64d833e89ed9ca9181442e61337fda8c3fd52c1a9fb38
