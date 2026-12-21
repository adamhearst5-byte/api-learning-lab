// Optional end-to-end checks for maintainers. The course itself needs only a browser.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { chromium, type Page } from 'playwright-core';

const file = new URL('./dist/browser/index.html', import.meta.url);
const html = await readFile(file);
const server = createServer((req, res) => {
  if (req.url !== '/nested/lab/') return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' }).end(html);
});
const browser = await chromium.launch(
  process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' },
);
const issues: string[] = [];
const watch = (page: Page) => {
  page.setDefaultTimeout(8500);
  page.on('pageerror', (e) => issues.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') issues.push(msg.text());
  });
  page.on('request', (r) => {
    if (!r.isNavigationRequest() && !r.url().startsWith('data:'))
      issues.push('Unexpected request ' + r.url());
  });
};
try {
  const page = await browser.newPage();
  watch(page);
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click();
  const text = (s: string) => page.getByText(s, { exact: true }).first().waitFor();
  const visit = async (path: string) => {
    await page.goto(file.href + '#' + path);
    await page.waitForFunction((p) => location.hash === '#' + p, path);
    await page.locator('main h1').first().waitFor();
  };
  await page.goto(file.href);
  await page.getByRole('link', { name: 'Start lesson' }).click();
  for (const [i, choice] of [1, 2, 0, 1, 2, 0].entries()) {
    const run = async () => {
      await click('Run request');
      await page.locator('.ex-result').waitFor();
    };
    await run();
    if (i === 0) {
      await click('View trace');
      await page.locator('.trace-steps button').nth(14).click();
      await text('REST handler');
      await page.locator('.trace-event').first().waitFor();
      await click('Explain this stage');
      await page
        .locator('dialog.tutor')
        .getByRole('button', { name: 'Explain this stage' })
        .click();
      await page
        .locator('.tutor-turn')
        .getByText(/Selected stage 15/)
        .first()
        .waitFor();
      await page.keyboard.press('Escape');
      await page.locator('dialog.trace[open]').waitFor();
      await click('Dismiss');
    }
    if ([1, 3, 4].includes(i)) {
      await page.locator('.ex-switch button').nth(1).click();
      await run();
    }
    if (i === 5) await run();
    await page.locator('.study-choices button').nth(choice).click();
    await click('Check answer');
    await text('Lesson complete!');
    await click('Continue');
  }
  await page.waitForURL('**#/learn/practice');
  await page.reload();
  await text('100%');
  console.log('Six lessons, trace, repeated write and progress passed');
  await visit('/learn/workshops');
  await page.getByLabel('Reviewed phase 15', { exact: true }).check();
  await page.reload();
  assert.equal(await page.getByLabel('Reviewed phase 15', { exact: true }).isChecked(), true);
  assert.equal(await page.locator('.work-grid article').count(), 18);
  for (const path of [
    'http',
    'identity',
    'ops',
    'final',
    'faults',
    'tests',
    'code',
    'architecture',
    'guide',
    'glossary',
    'debug',
    'playground',
    'workshops',
  ]) {
    await visit('/learn/' + path);
    await page.locator('main h1').first().waitFor();
    // Wait for the requested screen before measuring lazy-loaded content.
    await page.waitForFunction(
      (p) => document.querySelector('main h1')?.textContent?.toLowerCase().includes(p),
      (
        {
          http: 'http',
          identity: 'identity',
          ops: 'operations',
          final: 'capstone',
          faults: 'fault',
          tests: 'bench',
          code: 'walkthrough',
          architecture: 'architecture',
          guide: 'how to',
          glossary: 'glossary',
          debug: 'debug',
          playground: 'playground',
          workshops: '18 phases',
        } as Record<string, string>
      )[path]!,
    );
    assert.equal(await page.locator('a[href^="/"]').count(), 0, 'Absolute link in ' + path);
    for (const width of [320, 768, 1280]) {
      await page.setViewportSize({ width, height: 910 });
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        'Overflow on ' + path + ' at ' + width,
      );
    }
    if (path === 'identity') {
      await click('4. Rehearse MSAL');
      await click('Simulate sign-in');
      await text('Signed in');
      await click('Acquire silently');
      await text('Cache hit');
      await click('Require interaction');
      await text('Interaction required');
      await click('Simulate popup');
      await text('Interaction complete');
      await click('Sign out');
      await text('Signed out');
    }
    if (path === 'faults') {
      await click('Run suite');
      await text('14 of 14 regression checks passed');
    }
    if (path === 'ops') {
      await click('Hold request');
      await click('Begin shutdown');
      await click('Release request');
      await click('Restart BFF');
    }
    if (path === 'final') {
      await click('Run six checks');
      await page.locator('.fin-results').first().waitFor();
    }
    if (path === 'http') {
      for (let i = 0; i < 4; i++) {
        await page.getByLabel('Test case').selectOption(String(i));
        await click('Run both requests');
        await page.locator('.curl-output').nth(1).waitFor();
        const [rest, graph] = await page.locator('.curl-output').allTextContents();
        assert.ok(rest?.startsWith(i === 2 ? 'REST · HTTP 404' : 'REST · HTTP 200'));
        assert.ok(graph?.startsWith('GraphQL · HTTP 200'));
        assert.ok(graph?.includes(['TypeScript Fundamentals', '[]', 'NOT_FOUND', 'FORBIDDEN'][i]!));
      }
    }
    console.log('Checked ' + path);
  }
  await page.getByRole('link', { name: 'Sandbox', exact: true }).click();
  await text('Example Learner One');
  await click('New request');
  await page.getByLabel('Summary', { exact: true }).fill('Synthetic browser test');
  await page.getByLabel('Details', { exact: true }).fill('A fictional request');
  await click('Create request');
  await page.locator('button.ticket').filter({ hasText: 'Synthetic browser test' }).waitFor();
  assert.equal(
    await page.locator('button.ticket').filter({ hasText: 'Synthetic browser test' }).count(),
    1,
  );
  await click('API activity');
  await text('Correlation ID');
  await click('Dismiss');
  await page.getByLabel('Demo role').selectOption('reader');
  await text('Read only');
  await page.getByRole('link', { name: '← API Lab' }).click();
  await text('100%');
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const nested = 'http://127.0.0.1:' + address.port + '/nested/lab/#/learn/lesson/http';
  await page.goto(nested);
  await page.reload();
  await click('Run request');
  await page.locator('.ex-result').waitFor();
  await click('Ask the lab tutor');
  await text('Local lab notes · How to enable Claude');
  await page.getByText('Local lab notes · How to enable Claude').click();
  assert.equal(await page.getByLabel('Ask Claude').count(), 0);
  assert.equal(
    await page.getByRole('link', { name: /Open in my local lab/ }).getAttribute('href'),
    'http://127.0.0.1:5173/learn/lesson/http',
  );
  assert.deepEqual(issues, []);
  console.log('Sandbox, nested hosting and no external requests passed');
} catch (e) {
  console.error(issues.slice(0, 5));
  throw e;
} finally {
  server.close();
  await browser.close();
}
