/* global Event, window, URL */
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { env } from 'node:process';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const chrome = env.STUDIO_TEST_CHROME;

test(
  'Studio recovers from gateway errors and preserves a mounted draft',
  {
    skip: !chrome,
    timeout: 45_000,
  },
  async (t) => {
    const vite = await createServer({
      server: { host: '127.0.0.1', port: 0, strictPort: true },
      plugins: [
        {
          name: 'reliability-session-stream',
          configureServer(server) {
            server.middlewares.use(
              '/api/workspace/session/changes',
              (_req, res) => {
                res.writeHead(200, { 'Content-Type': 'text/event-stream' });
                res.write('event: heartbeat\ndata: {}\n\n');
              },
            );
          },
        },
      ],
    });
    t.after(() => vite.close());
    await vite.listen();
    const base = 'http://127.0.0.1:' + vite.httpServer.address().port;
    const browser = await chromium.launch({ executablePath: chrome });
    t.after(() => browser.close());
    const page = await browser.newPage();
    let sessionReads = 0;
    let recordReads = 0;
    let writes = 0;
    const errors = [];
    page.on('pageerror', (error) => errors.push(error));
    const gateway = [502, 503, 504];
    const recordFailures = [502, 504];
    const session = {
      authenticated: true,
      email: 'owner@example.test',
      role: 'owner',
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    };
    await page.route('**/api/workspace/**', async (route) => {
      if (new URL(route.request().url()).pathname.endsWith('/clients/options'))
        return route.fulfill({ json: { items: [], next: null } });
      const path = route.request().url().split('/').at(-1);
      if (route.request().method() !== 'GET') writes++;
      if (path === 'session') {
        sessionReads++;
        const status = gateway.shift();
        return status
          ? route.fulfill({ status, body: 'Gateway failure' })
          : route.fulfill({ json: session });
      }
      if (path === 'changes') {
        // Keep the event stream open on a real loopback response.
        return route.continue();
      }
      if (route.request().url().includes('/operations/') || path === 'records' || path === 'estimate') {
        recordReads++;
        const status = recordFailures.shift();
        if (status) return route.fulfill({ status, body: 'Gateway failure' });
        return route.fulfill({
          json: {
            revision: 1,
            data: {
              settings: { packages: [], team: [] },
              clients: [],
              quotes: [],
              bookings: [],
              documents: [],
              leads: [],
              shoots: [],
              expenses: [],
              payments: [],
            },
          },
        });
      }
      return route.fulfill({ status: 204 });
    });

    const reconnecting = page.getByText(
      /Preparing your workspace/,
    );
    await page.goto(base + '/estimates/new');
    await reconnecting.waitFor();
    await page.getByText(/Studio is temporarily unavailable/).waitFor();
    assert.equal(sessionReads, 3);
    const recover = performance.now();
    await page.getByRole('button', { name: 'Retry' }).click();
    const draft = page.getByLabel('Client name', { exact: true });
    await draft.fill('Local outage draft');
    t.diagnostic(
      JSON.stringify({
        recordsLoadMsAfterRetry: Math.round(performance.now() - recover),
        recordReads,
      }),
    );
    assert.equal(recordReads, 3);
    assert.equal(sessionReads, 4);

    await page.context().setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await page.getByText(/Studio is offline/).waitFor();
    await page.context().setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await page.locator('.studio-connection').waitFor({ state: 'hidden' });
    await draft.waitFor();
    assert.equal(await draft.inputValue(), 'Local outage draft');
    for (let reopening = 0; reopening < 3; reopening++) {
      await page.reload();
      await draft.waitFor();
      assert.equal(await page.locator('input[name=password]').count(), 0);
    }
    t.diagnostic(
      'Three consecutive Studio openings restored the active session.',
    );
    assert.equal(writes, 0);
    assert.deepEqual(errors, []);
  },
);
