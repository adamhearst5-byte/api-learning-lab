# Private tutor deployment bundle

This branch contains the server module for manual deployment in the Cloudflare Workers dashboard. Source revision [6addbc1](https://github.com/adamhearst5-byte/api-learning-lab/tree/6addbc1c08b41afd5eb2ebc898d3767fdaebab7c). See the [tutor setup](https://github.com/adamhearst5-byte/api-learning-lab/blob/main/docs/lab-tutor.md). This branch does not publish the GitHub Pages site.

Run `npm ci` and `npm run build:tutor` on the source revision to rebuild. The module here is `apps/learning-ui/dist/tutor/worker.mjs` renamed to `worker.js`. Use the raw file contents to replace the example script in the Worker editor. Keep owner configuration and credentials in the Worker's runtime secrets. Never add them to this file or repository.

SHA-256 of worker.js • 1703beb76917b0c88a57daf3d7b9f21efcc82893bf4644823eca49c8c50c1e2d
