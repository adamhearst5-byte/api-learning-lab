# Private tutor deployment bundle

This branch contains the server module for manual deployment in the Cloudflare Workers dashboard. Source revision [c413eb5](https://github.com/adamhearst5-byte/api-learning-lab/tree/c413eb56d606edecb8ae29c75de305a8c3a6019e). See the [tutor setup](https://github.com/adamhearst5-byte/api-learning-lab/blob/main/docs/lab-tutor.md). This branch does not publish the GitHub Pages site.

Run `npm ci` and `npm run build:tutor` on the source revision to rebuild. The module here is `apps/learning-ui/dist/tutor/worker.mjs` renamed to `worker.js`. Use the raw file contents to replace the example script in the Worker editor. Keep owner configuration and credentials in the Worker's runtime secrets. Never add them to this file or repository.

SHA-256 of worker.js • 6a1ecf732da6ec2a3b68f4da26b6fc9ca8f9bc857923fb659b6805901c70155d
