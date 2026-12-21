# Private tutor deployment bundle

This branch contains the server module for manual deployment in the Cloudflare Workers dashboard. Source revision [01ed892](https://github.com/adamhearst5-byte/api-learning-lab/tree/01ed8925e4f593f158cab7b7bc9be763b2fe1932). See the [tutor setup](https://github.com/adamhearst5-byte/api-learning-lab/blob/main/docs/lab-tutor.md). This branch does not publish the GitHub Pages site.

Run `npm ci` and `npm run build:tutor` on the source revision to rebuild. The module here is `apps/learning-ui/dist/tutor/worker.mjs` renamed to `worker.js`. Use the raw file contents to replace the example script in the Worker editor. Keep owner configuration and credentials in the Worker's runtime secrets. Never add them to this file or repository.

SHA-256 of worker.js • a854d9b0dadac3ae3ae25af0ba1c3a999f0fd4f70403bd125bcd0fc45e3adf28
