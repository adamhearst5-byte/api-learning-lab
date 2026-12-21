# Private tutor deployment bundle

This branch contains the server module for manual deployment in the Cloudflare Workers dashboard. Source revision [570c21a](https://github.com/adamhearst5-byte/api-learning-lab/tree/570c21a8c28d1692a52064e79adda6925119549c). See the [tutor setup](https://github.com/adamhearst5-byte/api-learning-lab/blob/main/docs/lab-tutor.md). This branch does not publish the GitHub Pages site.

Run `npm ci` and `npm run build:tutor` on the source revision to rebuild. The module here is `apps/learning-ui/dist/tutor/worker.mjs` renamed to `worker.js`. Use the raw file contents to replace the example script in the Worker editor. Keep owner configuration and credentials in the Worker's runtime secrets. Never add them to this file or repository.

SHA-256 of worker.js • 59a7d52a727068c11cf9ccb1000b16a41ce9e488b80e57c777153459806cae34
