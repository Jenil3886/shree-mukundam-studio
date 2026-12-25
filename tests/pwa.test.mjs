/* global document, navigator, console, fetch, performance, caches, window, Event, PerformanceObserver */
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { readFile } from 'node:fs/promises';
import { env } from 'node:process';
import { join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const chrome = env.STUDIO_TEST_CHROME;
const output = env.PWA_REVIEW;
const scope = '/studio/app/';
const widths = [320, 360, 390, 430, 768, 820, 1024, 1440, 1920];
const records = {
  revision: 1,
  data: {
    settings: { packages: [], team: [] },
    clients: [
      {
        id: 'sample',
        name: 'Review client',
        phone: '',
        couple: '',
        address: '',
      },
    ],
    quotes: [],
    bookings: [],
    expenses: [],
    payments: [],
    documents: [],
    leads: [],
    shoots: [],
  },
};

test(
  'Studio installation, scoped cache, session lock and user-controlled updates',
  { skip: !chrome },
  async (t) => {
    const browser = await chromium.launch({ executablePath: chrome });
    t.after(() => browser.close());
    let staticRequests = 0;
    let role = 'owner',
      revision = 1,
      delay = 0,
      mutations = 0;
    const expiresAt = new Date(Date.now() + 3600000).toISOString();
    async function start(directory) {
      const server = await preview({
        configFile: false,
        build: { outDir: directory },
        preview: { host: '127.0.0.1', port: 0 },
        plugins: [
          {
            name: 'isolated-studio',
            configurePreviewServer(server) {
              server.middlewares.use(async (req, res, next) => {
                if (req.url.startsWith('/assets/')) staticRequests++;
                const url = req.url.split('?')[0];
                if (url === scope + 'sw.js') {
                  res.setHeader('Content-Type', 'application/javascript');
                  const source = await readFile(
                    join(directory, 'studio/app/sw.js'),
                    'utf8',
                  );
                  res.end(
                    source.replace(
                      /const BUILD_ID = "[^"]+";/,
                      'const BUILD_ID = "test-' + revision + '";',
                    ),
                  );
                  return;
                }
                if (!url.startsWith('/api/')) return next();
                res.setHeader('Cache-Control', 'no-store');
                res.setHeader('Content-Type', 'application/json');
                if (url.endsWith('/changes')) {
                  res.setHeader('Content-Type', 'text/event-stream');
                  res.write(': connected\n\n');
                  return;
                }
                if (url.endsWith('/session')) {
                  if (delay)
                    await new Promise((resolve) =>
                      globalThis.setTimeout(resolve, delay),
                    );
                  if (!role) res.statusCode = 401;
                  res.end(
                    JSON.stringify({
                      authenticated: !!role,
                      role,
                      email: role + '@example.test',
                      expiresAt,
                    }),
                  );
                  return;
                }
                if (
                  url.endsWith('/clients') ||
                  url.includes('/clients/options')
                ) {
                  res.end(
                    JSON.stringify({
                      revision: records.revision,
                      next: null,
                      items: records.data.clients.map((client) => ({
                        ...client,
                        bookingCount: 0,
                        receivedPaise: 0,
                        outstandingPaise: 0,
                      })),
                    }),
                  );
                  return;
                }
                if (req.url.endsWith('/reports?view=overview'))
                  return res.end(
                    JSON.stringify({
                      series: [],
                      totals: {
                        revenue: 0,
                        collections: 0,
                        vendor: 0,
                        overhead: 0,
                        team: 0,
                        cash: 0,
                        profit: 0,
                      },
                      balances: { due: 0, team: 0, vendor: 0 },
                      review: 0,
                    }),
                  );
                if (url.endsWith('/logout')) role = '';
                else if (req.method !== 'GET') mutations++;
                res.end(
                  JSON.stringify(
                    url.endsWith('/records') ||
                      url.includes('/operations/') ||
                      url.includes('/sales/')
                      ? records
                      : {
                          backlog: [],
                          members: [],
                          work: [],
                          bookings: 0,
                          vacant: 0,
                          pending: 0,
                          deadlines: [],
                          active: 0,
                          projects: [],
                          cash: [],
                          expenses: [],
                          costs: [],
                          setupRequired: false,
                          items: [],
                          services: [],
                          counts: {},
                          total: 0,
                        },
                  ),
                );
              });
            },
          },
        ],
      });
      t.after(() => server.close());
      return 'http://127.0.0.1:' + server.httpServer.address().port;
    }
    async function measure(origin, path, standalone) {
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      });
      page.setDefaultTimeout(5000);
      page.on('pageerror', (error) => console.log(error.message));

      page.on('console', (msg) => {
        if (msg.type() === 'error') console.log(msg.text().slice(0, 180));
      });
      t.after(() => page.close());
      if (standalone)
        await page.addInitScript(() => {
          const nativeMatch = window.matchMedia.bind(window);
          window.matchMedia = (query) =>
            query === '(display-mode: standalone)'
              ? nativeMatch('all')
              : nativeMatch(query);
        });
      await page.addInitScript(() => {
        window.vitals = { cls: 0 };
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries())
            if (!entry.hadRecentInput) window.vitals.cls += entry.value;
        }).observe({ type: 'layout-shift', buffered: true });
        new PerformanceObserver((list) => {
          window.vitals.lcp = list.getEntries().at(-1).startTime;
        }).observe({ type: 'largest-contentful-paint', buffered: true });
      });
      for (const run of ['cold', 'warm']) {
        staticRequests = 0;
        await page.goto(origin + path);
        await page
          .locator('.crm-dashboard')
          .waitFor()
          .catch(async (e) => {
            console.log(
              page.url(),
              (await page.locator('body').innerText()).slice(0, 320),
            );
            throw e;
          });
        const ready = await page.evaluate(() => performance.now());
        if (path.startsWith(scope))
          await page.evaluate(() =>
            navigator.serviceWorker.ready.then(() => true),
          );
        await page.waitForTimeout(450);
        console.log(
          path,
          run,
          await page.evaluate(() => ({
            ...window.vitals,
            worker: performance.getEntriesByType('navigation')[0].workerStart,
            workerDispatchMs: performance.getEntriesByType('navigation')[0]
              .workerStart
              ? performance.getEntriesByType('navigation')[0].fetchStart -
                performance.getEntriesByType('navigation')[0].workerStart
              : 0,
            workerZeroTransfer: performance
              .getEntriesByType('resource')
              .filter((r) => r.workerStart > 0 && r.transferSize === 0).length,
          })),
          { ready, staticRequests },
        );
      }
      return page;
    }
    if (env.PWA_BASELINE) {
      const old = await measure(
        await start(env.PWA_BASELINE),
        '/dashboard',
        false,
      );
      await old.close();
    }
    const origin = await start('dist');
    const regular = await measure(origin, '/dashboard', false);
    const page = await measure(origin, scope + 'dashboard', true);
    const capture = async (name, target = page) => {
      if (output)
        await target.screenshot({ path: join(output, name + '.png') });
    };
    for (const target of [regular, page]) {
      for (const width of widths) {
        await target.setViewportSize({
          width,
          height: width === 820 ? 450 : 844,
        });
        assert.equal(
          await target.locator('.studio-tabs').isVisible(),
          width < 1024,
        );
        assert.ok(
          await target.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
          String(width),
        );
        if (width === 390 || width === 820 || width === 1440)
          await capture((target === page ? 'app' : 'browser') + width, target);
      }
      await target.setViewportSize({ width: 390, height: 844 });
      const start = Date.now();
      await target.locator('.studio-tabs a[href$="/clients"]').tap();
      await target.getByText('Review client').first().waitFor();
      console.log('client navigation ms', Date.now() - start);
      await target.getByRole('button', { name: 'More', exact: true }).tap();
      await target.locator('#studio-menu[open]').waitFor();
      await capture('more', target);
      await target.keyboard.press('Escape');
    }
    assert.equal(
      await regular.evaluate(() => navigator.serviceWorker.controller),
      null,
    );
    const session = await page.context().newCDPSession(page);
    assert.ok(
      await page.evaluate(
        () => window.matchMedia('(display-mode: standalone)').matches,
      ),
    );
    console.log(
      'Installability',
      await session.send('Page.getInstallabilityErrors'),
    );
    assert.equal(
      await page.evaluate(() => navigator.serviceWorker.controller.scriptURL),
      origin + scope + 'sw.js',
    );
    await t.test(
      'Settings consumes each install event once and waits for confirmation',
      async () => {
        const target = await browser.newPage();
        target.setDefaultTimeout(5000);
        await target.goto(origin + scope + 'dashboard');
        await target.locator('.crm-dashboard').waitFor();
        const install = target.getByRole('button', { name: 'Install App' });
        const offer = (outcome) =>
          target.evaluate((outcome) => {
            window.prompts ??= 0;
            const event = new Event('beforeinstallprompt', {
              cancelable: true,
            });
            event.prompt = async () => {
              window.prompts++;
              if (outcome === 'error') throw new Error('Installer unavailable');
              return { outcome };
            };
            return window.dispatchEvent(event);
          }, outcome);
        assert.equal(await offer('dismissed'), false);
        assert.equal(await install.count(), 0);
        const trigger = target.getByRole('button', { name: /Profile for/ });
        await trigger.focus();
        await target.keyboard.press('Enter');
        const dropdown = target.locator('.account-popup');
        await dropdown.waitFor();
        assert.deepEqual(await dropdown.locator('a,button').allTextContents(), [
          'View Profile',
          'Logout',
        ]);
        assert.equal(await dropdown.getByText('owner@example.test').count(), 1);
        assert.equal(await target.getByText(/Install (Studio|App)/).count(), 0);
        await target.keyboard.press('Escape');
        await target
          .getByRole('link', { name: 'Settings', exact: true })
          .click();
        await target
          .getByRole('link', { name: 'Application', exact: true })
          .click();
        await install.waitFor();
        assert.equal(await target.evaluate(() => window.prompts), 0);
        await install.click();
        await target.getByText(/Installation dismissed/).waitFor();
        await install.click();
        await target.getByRole('dialog').waitFor();
        assert.equal(await target.evaluate(() => window.prompts), 1);
        await target.keyboard.press('Escape');
        await offer('error');
        await install.click();
        await target.getByText(/Could not open the installer/).waitFor();
        assert.equal(await target.getByText('App Installed').count(), 0);
        await offer('accepted');
        await install.click();
        await target.getByText(/Installation requested/).waitFor();
        assert.equal(await target.getByText('App Installed').count(), 0);
        await target.evaluate(() =>
          window.dispatchEvent(new Event('appinstalled')),
        );
        await target.getByText('App Installed').waitFor();
        await offer('accepted');
        assert.equal(await install.count(), 0);
        assert.equal(await target.evaluate(() => window.prompts), 3);
        await target.close();
      },
    );
    await t.test(
      'Personal settings, keyboard access and security confirmation',
      async () => {
        const account = await browser.newPage();
        account.setDefaultTimeout(5000);
        await account.goto(origin + scope + 'settings');
        const trigger = account.getByRole('button', {
          name: 'Profile for My account',
        });
        const menu = account.locator('.account-popup');
        for (const width of [320, 390, 768, 1440]) {
          await account.setViewportSize({ width, height: 800 });
          await trigger.click();
          await menu.waitFor();
          assert.ok(
            await menu.evaluate(
              (el) =>
                el.getBoundingClientRect().right <= window.innerWidth &&
                el.getBoundingClientRect().left >= 0 &&
                document.documentElement.scrollWidth <= window.innerWidth,
            ),
          );
          if (width >= 768) {
            await account.locator('.settings-navigation').waitFor();
            assert.ok(
              await account.evaluate(() => {
                const main = document.querySelector('main');
                const title = document.querySelector('.settings-title');
                const nav = document.querySelector('.settings-navigation');
                const left =
                  main.getBoundingClientRect().left +
                  parseFloat(window.getComputedStyle(main).paddingLeft);
                return (
                  Math.abs(title.getBoundingClientRect().left - left) < 1 &&
                  parseFloat(window.getComputedStyle(nav).borderRightWidth) >
                    0 &&
                  (window.innerWidth < 1024 ||
                    (nav.offsetWidth >= 200 && nav.offsetWidth <= 220))
                );
              }),
            );
          }
          await account.mouse.click(3, 2);
          await menu.waitFor({ state: 'hidden' });
        }
        await trigger.focus();
        await account.keyboard.press('ArrowDown');
        await account.keyboard.press('Escape');
        assert.ok(
          await trigger.evaluate((el) => el === document.activeElement),
        );
        await trigger.click();
        await menu.getByText('View Profile').click();
        await account.waitForURL('**/profile');
        const edit = account.getByRole('button', { name: 'Edit Profile' });
        const cancel = account.getByRole('button', {
          name: 'Cancel',
          exact: true,
        });
        const view = account.locator('.profile-view');
        await edit.waitFor();
        assert.equal(
          await view.locator('input, textarea, .settings-save').count(),
          0,
        );
        assert.equal(await view.locator('dd').count(), 8);
        assert.ok((await view.getByText('Not provided').count()) > 0);
        await edit.click();
        await cancel.click();
        await edit.waitFor();
        assert.equal(await account.getByRole('dialog').count(), 0);
        await edit.click();
        const email = account.getByLabel('Registered email');
        assert.equal(await email.inputValue(), 'owner@example.test');
        assert.equal(await email.isEditable(), false);
        assert.equal(
          await account.getByLabel('Account role').isEditable(),
          false,
        );
        const first = account.getByLabel('First name');
        const display = account.getByLabel('Display name');
        const save = account.getByRole('button', { name: 'Save Changes' });
        assert.equal(await save.isDisabled(), true);
        const indicator = account.locator('.save-indicator');
        await indicator.getByText('All changes saved').waitFor();
        await first.fill('Studio');
        await indicator.getByText('Unsaved changes').waitFor();
        await first.fill('');
        await indicator.getByText('All changes saved').waitFor();
        await first.fill('Studio');
        await account.getByLabel('Last name').fill('Reviewer');
        assert.equal(await display.inputValue(), 'Studio Reviewer');
        await display.fill('Custom Name');
        await first.fill('Local');
        assert.equal(await display.inputValue(), 'Custom Name');
        await account.getByLabel('Mobile number').fill('123');
        assert.equal(await save.isDisabled(), true);
        await account.getByLabel('Mobile number').fill('+44 7700 900123');
        assert.equal(await save.isEnabled(), true);
        const away = account.getByRole('link', {
          name: 'Appearance',
          exact: true,
        });
        const leave = account.getByRole('dialog', { name: 'Unsaved changes' });
        await away.click();
        await leave.getByRole('button', { name: 'Cancel' }).click();
        assert.equal(await first.inputValue(), 'Local');
        let posts = 0;
        await account.route('**/workspace/profile', async (route) => {
          posts++;
          await route.fulfill({
            status: 422,
            json: { message: 'Profile failed.' },
          });
        });
        await away.click();
        await leave.getByRole('button', { name: 'Save & Leave' }).click();
        await account.getByRole('button', { name: 'Retry' }).waitFor();
        assert.equal(await display.inputValue(), 'Custom Name');
        assert.equal(posts, 1);
        assert.ok(account.url().endsWith('/profile'));
        await account.unroute('**/workspace/profile');
        await cancel.click();
        const confirm = account.getByRole('dialog', {
          name: 'Discard profile changes?',
        });
        await confirm.getByRole('button', { name: 'Keep editing' }).click();
        assert.equal(await display.inputValue(), 'Custom Name');
        await cancel.click();
        await confirm.getByRole('button', { name: 'Discard' }).click();
        await edit.click();
        assert.equal(await first.inputValue(), '');
        assert.equal(await save.isDisabled(), true);
        await account
          .getByRole('link', { name: 'Appearance', exact: true })
          .click();
        for (const theme of ['dark', 'light', 'system']) {
          await account
            .locator('.appearance-option')
            .filter({ hasText: theme })
            .click();
          assert.equal(
            await account.evaluate(
              () => document.documentElement.dataset.appearance,
            ),
            theme,
          );
        }
        await account.reload();
        await account.getByText('Interface theme').waitFor();
        assert.equal(
          await account.evaluate(
            () => document.documentElement.dataset.appearance,
          ),
          'system',
        );
        await account
          .getByRole('link', { name: 'Security', exact: true })
          .click();
        await account
          .getByRole('button', { name: 'Sign out all devices', exact: true })
          .click();
        await account
          .getByRole('dialog', { name: 'Sign out all devices' })
          .getByLabel(/Current password/)
          .waitFor();
        await account.keyboard.press('Escape');
        await account.getByRole('dialog').waitFor({ state: 'hidden' });
        assert.equal(
          await account.getByText('Switch Account', { exact: true }).count(),
          0,
        );
        await account
          .getByRole('heading', { name: 'Current Session' })
          .waitFor();
        await account.getByText('Session verified').waitFor();
        assert.equal(
          await account
            .locator('.security-details time')
            .getAttribute('datetime'),
          expiresAt,
        );
        await account
          .getByRole('button', { name: 'Sign out all devices' })
          .click();
        await account.route('**/workspace/sessions/revoke-all', (route) =>
          route.fulfill({
            status: 403,
            json: { message: 'Password rejected' },
          }),
        );
        await account
          .getByRole('dialog', { name: 'Sign out all devices' })
          .getByLabel(/Current password/)
          .fill('wrong');
        await account
          .getByRole('dialog')
          .getByRole('button', { name: 'Sign out all devices' })
          .click();
        await account.getByText('Password rejected').waitFor();
        await account.keyboard.press('Escape');
        await account.getByRole('dialog').waitFor({ state: 'hidden' });
        await account.close();
      },
    );
    await t.test(
      'Dedicated settings pages isolate edits and preserve optional validity',
      async () => {
        const target = await browser.newPage({
          viewport: { width: 375, height: 812 },
        });
        target.setDefaultTimeout(5000);
        const settings = {
          ...records.data.settings,
          name: 'Sample',
          address: '',
          contacts: '',
          email: '',
          terms: 'Do not change',
          quotationValidityDays: null,
        };
        let submitted;
        await target.route('**/workspace/operations/inventory', (route) =>
          route.fulfill({
            json: {
              ...records,
              data: { ...records.data, settings: submitted ?? settings },
            },
          }),
        );
        await target.route(
          '**/workspace/commands?response=receipt',
          (route) => {
            submitted = route.request().postDataJSON().command.settings;
            return route.fulfill({
              json: {
                revision: 2,
                data: { ...records.data, settings: submitted },
                result: {},
              },
            });
          },
        );
        await target.goto(origin + scope + 'settings');
        const navigation = target.getByRole('navigation', {
          name: 'Settings categories',
        });
        await navigation.waitFor();
        assert.equal(await navigation.getByRole('link').count(), 11);
        await navigation
          .getByRole('link', { name: 'Backup & Recovery' })
          .waitFor();
        await navigation.getByRole('link', { name: 'System Health' }).waitFor();
        await navigation.getByText('Quotation Settings').waitFor();
        await navigation.getByText('Studio Details').click();
        await target.getByLabel('Address', { exact: true }).fill('New address');
        assert.equal(await target.locator('textarea').count(), 0);
        await target
          .getByRole('button', { name: 'Save Studio Details' })
          .click();
        await target
          .locator('.save-indicator')
          .getByText('Studio Details saved.')
          .waitFor();
        assert.equal(submitted.address, 'New address');
        assert.equal(submitted.terms, settings.terms);
        assert.equal('quotationValidityDays' in submitted, false);
        await target.goBack();
        await navigation.getByText('Documents').click();
        await target.waitForURL('**/settings/documents');
        await target.getByLabel('Default Estimate & Order Terms').waitFor();
        await target.reload();
        const terms = target.getByLabel('Default Estimate & Order Terms');
        await terms.waitFor();
        await terms.fill('Changed');
        await target
          .locator('.save-indicator')
          .getByText('Unsaved changes')
          .waitFor();
        await terms.fill(settings.terms);
        await target
          .locator('.save-indicator')
          .getByText('All changes saved')
          .waitFor();
        await terms.focus();
        const footer = target.locator('.settings-save');
        const focused = await footer.boundingBox();
        await terms.blur();
        assert.equal((await footer.boundingBox()).y, focused.y);
        assert.equal(await target.locator('#application').count(), 0);
        await target.close();
      },
    );
    await t.test(
      'Browser-specific instructions appear only on request and never imply success',
      async () => {
        for (const [name, agent, width, step] of [
          ['iphone', 'iPhone Safari/604', 390, 'Add to Home Screen'],
          ['ipad', 'Macintosh Safari/604', 820, 'Add to Home Screen'],
          ['safari', 'Macintosh Version/18.1 Safari/605', 1440, 'Add to Dock'],
          [
            'chrome',
            'Macintosh Chrome/130 Safari/605',
            1280,
            'Install page as app',
          ],
          [
            'edge',
            'Chrome/130 Safari/605 Edg/130',
            1280,
            'Install this site as an app',
          ],
          [
            'android',
            'Android Chrome/130 Mobile Safari/605',
            320,
            'Add to Home screen',
          ],
          ['android-edge', 'Android Chrome/130 EdgA/130', 390, 'Add to phone'],
          ['android-firefox', 'Android Firefox/130', 390, 'Install'],
          ['unsupported', 'Firefox/130', 390, null],
          ['old-safari', 'Macintosh Version/16.2 Safari/605', 1280, null],
        ]) {
          const target = await browser.newPage({
            userAgent: agent,
            viewport: { width, height: 844 },
            hasTouch: width < 1000,
          });
          target.setDefaultTimeout(5000);
          await target.addInitScript((name) => {
            if (name === 'ipad') {
              Object.defineProperty(navigator, 'platform', {
                value: 'MacIntel',
              });
              Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 });
            }
            if (name === 'iphone' || name === 'edge')
              window.localStorage.setItem('studio-appearance', 'dark');
          }, name);
          await target.goto(origin + scope + 'settings/install');
          await target.locator('#application').waitFor();
          const install = target.getByRole('button', { name: 'Install App' });
          if (!step) {
            assert.equal(await install.count(), 0);
            await target.getByText(/Installation is unavailable/).waitFor();
          } else {
            const dialog = target.getByRole('dialog');
            assert.equal(await dialog.count(), 0);
            await capture(name + '-application', target);
            await install.click();
            await dialog.getByText(step, { exact: true }).waitFor();
            if (name === 'safari')
              assert.match(
                await dialog.innerText(),
                /File[\s\S]*Add to Dock[\s\S]*Add\./,
              );
            assert.ok(
              await dialog.evaluate(
                (el) =>
                  el.scrollWidth <= el.clientWidth &&
                  document.documentElement.scrollWidth <= window.innerWidth,
              ),
            );
            await capture(name + '-instructions', target);
            if (name === 'iphone')
              await dialog.getByText('Done', { exact: true }).click();
            else await target.keyboard.press('Escape');
            await dialog.waitFor({ state: 'hidden' });
            assert.ok(
              await install.evaluate((el) => el === document.activeElement),
            );
            assert.equal(await target.getByText('App Installed').count(), 0);
          }
          await target.close();
        }
      },
    );
    await page.goto(origin + scope + 'settings/install');
    await page.getByText('App Installed').waitFor();
    assert.equal(
      await page.getByRole('button', { name: 'Install App' }).count(),
      0,
    );
    await page.goto(origin + scope + 'clients');
    await page.getByText('Review client').first().waitFor();
    await page.context().setOffline(true);
    await page
      .getByText(/Studio is offline/)
      .first()
      .waitFor();
    await capture('offline');
    assert.equal(await page.locator('#studio-main').isVisible(), true);
    assert.ok(await page.locator('[inert] #studio-main').count());
    delay = 700;
    await page.context().setOffline(false);
    await page.getByText(/Reconnecting/).waitFor();
    await capture('reconnecting');
    await page.locator('.studio-connection').waitFor({ state: 'hidden' });
    await page.getByText('Review client').first().waitFor();
    delay = 0;
    await page.context().setOffline(true);
    await page.reload();
    await page.getByRole('heading', { name: 'Studio is offline' }).waitFor();
    await capture('offline-launch');
    await page.getByRole('link', { name: 'Retry' }).waitFor();
    // Chrome can report online in a new service-worker document even
    // while Playwright blocks all requests. Simulate the missing transition.
    const missingOfflineEvent = await page.evaluate(() => navigator.onLine);
    await page.context().setOffline(false);
    if (missingOfflineEvent)
      await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await page.getByText('Review client').first().waitFor();
    await page.goto(origin + scope + 'dashboard');
    await page.locator('.crm-dashboard').waitFor();
    await page.evaluate(async () => {
      await (await fetch('/api/workspace/records')).text();
      await (await fetch('/api/private/receipt.pdf?token=test')).text();
      await (await fetch('/api/workspace/commands', { method: 'POST' })).text();
      await caches.open('other-app');
    });
    const keys = () =>
      page.evaluate(async () =>
        Promise.all(
          (await caches.keys()).map(async (key) => [
            key,
            (await (await caches.open(key)).keys()).map((r) => r.url),
          ]),
        ),
      );
    const entries = await keys();
    const files = entries.find(
      ([key]) => key === 'shree-studio-static-test-1',
    )[1];
    assert.ok(files.length > 0);
    for (const url of files)
      assert.match(url, /\/assets\/[^/?]+-[\w-]{8}\.(js|css|woff2)$/);
    console.log('cache files', files.length);
    await page.goto(origin + scope + 'estimates/new');
    await page.locator('.estimate-editor').waitFor();
    const field = page.getByLabel('Client name', { exact: true });
    await field.fill('Unsubmitted');
    assert.equal(await field.inputValue(), 'Unsubmitted');
    revision++;
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update();
    });
    await page.getByText(/Studio update available/).waitFor();
    assert.equal(await field.inputValue(), 'Unsubmitted');
    await capture('update');
    await page.getByRole('button', { name: /Profile for/ }).click();
    await page.getByRole('button', { name: 'Logout', exact: true }).click();
    const discard = page.getByRole('dialog', {
      name: 'Discard unsaved changes?',
    });
    await discard.getByRole('button', { name: 'Keep editing' }).click();
    assert.equal(await field.inputValue(), 'Unsubmitted');
    await page.getByRole('button', { name: /Profile for/ }).click();
    await page.getByRole('button', { name: 'Logout', exact: true }).click();
    await discard.getByRole('button', { name: 'Discard changes' }).click();
    await Promise.all([
      page.waitForEvent('load'),
      page.getByText('Update and reload').click(),
    ]);
    await page.getByLabel(/Studio email address/i).waitFor();
    await page.waitForFunction(
      async () => !(await caches.keys()).includes('shree-studio-static-test-1'),
    );
    await page.waitForLoadState('load');
    assert.ok((await keys()).some(([key]) => key === 'other-app'));
    assert.equal(mutations, 1);
    await page.goto(origin + scope + 'clients');
    await page.waitForURL('**/studio/login**');
    assert.equal(await page.locator('#studio-main').count(), 0);
    role = 'manager';
    await page.goto(origin + scope + 'dashboard');
    await page.locator('.crm-dashboard').waitFor();
    assert.equal(await page.locator('a[href$="/team-payments"]').count(), 0);
    await page.goto(origin + scope + 'settings/install');
    await page.locator('#application').waitFor();
    assert.equal(await page.locator('#settings').count(), 0);
    await page.goto(origin + scope + 'dashboard');
    await page.locator('.crm-dashboard').waitFor();
    role = 'editor';
    await page.evaluate(() =>
      window.dispatchEvent(new Event('shree-session-check')),
    );
    await page.waitForURL('**/delivery');
    assert.equal(await page.locator('.studio-tabs a').count(), 1);
    role = '';
    await page.evaluate(() =>
      window.dispatchEvent(new Event('shree-session-check')),
    );
    await page.waitForURL('**/studio/login**');
    assert.equal(await page.locator('#studio-main').count(), 0);
  },
);
