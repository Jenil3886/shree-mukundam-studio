/* global document, localStorage, window, Event, getComputedStyle */
import assert from 'node:assert/strict';
import { env } from 'node:process';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const chrome = env.STUDIO_TEST_CHROME;
const output = env.STUDIO_STARTUP_REVIEW;
test(
  'Studio startup, bounded recovery and private session expiry',
  { skip: !chrome, timeout: 145000 },
  async (t) => {
    const server = await preview({
      configFile: false,
      preview: { host: '127.0.0.1', port: 0 },
    });
    t.after(() => server.close());
    const base = 'http://127.0.0.1:' + server.httpServer.address().port;
    const browser = await chromium.launch({ executablePath: chrome });
    t.after(() => browser.close());
    const capture = async (page, name) => {
      if (output) await page.screenshot({ path: join(output, name + '.png') });
    };
    async function fixture(width, theme, delay = 0) {
      const page = await browser.newPage({
        viewport: { width, height: width < 600 ? 844 : 900 },
        colorScheme: 'dark',
        reducedMotion: width === 768 ? 'reduce' : 'no-preference',
        serviceWorkers: 'block',
      });
      page.setDefaultTimeout(8000);
      await page.addInitScript(
        (value) => localStorage.setItem('studio-appearance', value),
        theme,
      );
      const mock = {
        page,
        reads: 0,
        delay,
        status: 200,
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
      };
      await page.route('**/api/**', async (route) => {
        const url = route.request().url();
        if (url.endsWith('/session')) {
          mock.reads++;
          await wait(mock.delay);
          return route.fulfill({
            status: mock.status,
            json: {
              authenticated: true,
              role: 'owner',
              email: 'owner@example.test',
              expiresAt: mock.expiresAt,
            },
          });
        }
        if (url.endsWith('/changes')) return;
        if (url.includes('bootstrap-status'))
          return route.fulfill({ json: { setupRequired: false } });
        return route.fulfill({
          json: {
            items: [],
            next: null,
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
      });
      return mock;
    }
    await Promise.all(
      [
        [1, 768, 'system'],
        [5, 1440, 'light'],
        [15, 390, 'dark'],
        [30, 390, 'light'],
        [60, 1440, 'dark'],
      ].map(async ([seconds, width, theme]) => {
        const mock = await fixture(width, theme, seconds * 1000);
        const { page } = mock;
        await page.goto(
          base + (width === 768 ? '/studio/app' : '') + '/estimates/new',
        );
        await page.getByText('Checking your Studio access…').waitFor();
        assert.equal(await page.locator('#studio-main').count(), 0);
        assert.equal(
          await page.evaluate(
            () => getComputedStyle(document.body).backgroundColor,
          ),
          theme === 'light' ? 'rgb(247, 247, 248)' : 'rgb(20, 20, 20)',
        );
        assert.equal(
          await page.locator('.studio-startup img:visible').count(),
          1,
        );
        if (width === 768)
          assert.equal(
            await page.evaluate(() => document.getAnimations().length),
            0,
          );
        await page.evaluate(() => window.dispatchEvent(new Event('focus')));
        if (seconds >= 5) {
          await page.evaluate(() => document.fonts.ready);
          await capture(
            page,
            (width === 390 ? 'mobile' : 'desktop') + '-' + theme,
          );
          await page.getByText('Connecting to Studio…').waitFor();
        }
        if (seconds >= 15)
          await page.getByText(/may be waking up/).waitFor({ timeout: 12500 });
        if (seconds === 60)
          await page.getByText(/Still waiting/).waitFor({ timeout: 23000 });
        await page
          .getByLabel('Client name', { exact: true })
          .waitFor({ timeout: seconds * 1000 + 8000 });
        assert.equal(mock.reads, 1);
        assert.equal(await page.locator('.studio-startup').count(), 0);
        t.diagnostic(seconds + 's: automatic entry, one session request');
        await page.close();
      }),
    );
    const mock = await fixture(390, 'dark');
    const { page } = mock;
    mock.status = 503;
    await page.clock.install();
    await page.goto(base + '/estimates/new');
    await page.getByText(/temporarily unavailable/).waitFor({ timeout: 12000 });
    await capture(page, 'mobile-unavailable');
    for (const delay of [8000, 15000, 30000, 15000, 90000]) {
      await page.clock.fastForward(delay + 100);
      await wait(180);
    }
    assert.equal(mock.reads, 7);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await wait(200);
    assert.equal(mock.reads, 7);
    mock.status = 200;
    await page.getByRole('button', { name: 'Retry' }).click();
    const input = page.getByLabel('Client name', { exact: true });
    await input.fill('Unsaved test draft');
    assert.equal(mock.reads, 8);
    await page.context().setOffline(true);
    await page
      .getByText('Studio is offline', { exact: true })
      .first()
      .waitFor();
    assert.ok(await input.isVisible());
    mock.delay = 1200;
    await page.context().setOffline(false);
    await page.getByText(/Reconnecting to Studio/).waitFor();
    await capture(page, 'mobile-reconnecting');
    await page.locator('.studio-connection').waitFor({ state: 'hidden' });
    assert.equal(await input.inputValue(), 'Unsaved test draft');
    assert.equal(mock.reads, 9);
    mock.status = 401;
    await page.evaluate(() =>
      window.dispatchEvent(new Event('shree-session-check')),
    );
    await page.locator('#studio-main').waitFor({ state: 'detached' });
    await page.waitForURL('**/studio/login**');
    assert.equal(await input.count(), 0);
    await page.close();

    const expiry = await fixture(390, 'light');
    await expiry.page.clock.install();
    expiry.expiresAt = new Date(Date.now() + 60000).toISOString();
    await expiry.page.goto(base + '/estimates/new');
    const field = expiry.page.getByLabel('Client name', { exact: true });
    await field.fill('Private draft');
    await expiry.page.context().setOffline(true);
    await expiry.page.locator('.studio-connection').waitFor();
    await expiry.page.clock.fastForward(61000);
    await expiry.page.locator('#studio-main').waitFor({ state: 'detached' });
    assert.equal(await field.count(), 0);
    assert.equal(expiry.reads, 1);
    await expiry.page.close();
  },
);
