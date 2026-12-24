/* global document, getComputedStyle */
import assert from 'node:assert/strict';
import { env } from 'node:process';
import { join } from 'node:path';
import { URL } from 'node:url';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const { STUDIO_TEST_CHROME: chrome, STUDIO_TEST_ARTIFACTS: output } = env;

test(
  'Studio access is responsive and preserves sign-in, recovery, and setup',
  { skip: !chrome },
  async (t) => {
    const vite = await createServer({
      server: { host: '127.0.0.1', port: 0, strictPort: true },
    });
    t.after(() => vite.close());
    await vite.listen();
    const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
    const browser = await chromium.launch({ executablePath: chrome });
    t.after(() => browser.close());
    const page = await browser.newPage({ colorScheme: 'light' });
    page.setDefaultTimeout(5000);
    let setupRequired = false;
    let signedIn = false;
    let mailUnavailable = false;
    const session = {
      authenticated: true,
      role: 'owner',
      email: 'owner@example.test',
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
    };
    await page.route('**/api/workspace/**', async (route) => {
      const path = new URL(route.request().url()).pathname.replace(
        '/api/workspace/',
        '',
      );
      if (path.startsWith('clients/options'))
        return route.fulfill({ json: { items: [], next: null } });
      if (path === 'session')
        return signedIn
          ? route.fulfill({ json: session })
          : route.fulfill({ status: 401, json: { error: 'Signed out' } });
      if (path === 'access/bootstrap-status')
        return route.fulfill({ json: { setupRequired } });
      if (path === 'login') {
        const { password } = route.request().postDataJSON();
        if (password !== 'test-password')
          return route.fulfill({
            status: 401,
            json: { message: 'Invalid credentials' },
          });
        signedIn = true;
        return route.fulfill({ json: session });
      }
      if (path === 'access/reset/request')
        return mailUnavailable
          ? route.fulfill({
              status: 503,
              json: { message: 'Email unavailable' },
            })
          : route.fulfill({ json: { accepted: true } });
      if (path.endsWith('/verify'))
        return route.fulfill({ json: { role: 'editor' } });
      if (
        path.startsWith('operations/') ||
        path === 'records' ||
        path === 'sales/estimate'
      )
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
      return route.fulfill({ status: 204 });
    });
    const heading = (name) =>
      page.getByRole('heading', { name, exact: true }).waitFor();
    const button = (name) => page.getByRole('button', { name, exact: true });
    const capture = async (name) => {
      if (output) await page.screenshot({ path: join(output, name + '.png') });
    };
    const fitAccess = async () => {
      for (const [width, height] of [
        ...[320, 360, 375, 390, 393, 414, 430, 480, 768, 820, 1024].map(
          (width) => [width, 844],
        ),
        [667, 375],
      ]) {
        await page.setViewportSize({ width, height });
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth),
          width,
        );
      }
      await page.setViewportSize({ width: 360, height: 640 });
    };
    await page.goto(origin + '/studio/login?next=%2Festimates%2Fnew');
    await heading('Welcome back');
    for (const [width, height] of [
      [1440, 900],
      [1920, 1080],
      [768, 900],
      [360, 640],
    ]) {
      await page.setViewportSize({ width, height });
      const card = page.getByRole('region', { name: 'Welcome back' });
      const box = await card.boundingBox();
      assert.ok(box.width <= 432);
      const photo = page.locator('.access-photography');
      const panel = await page.locator('.access-panel').boundingBox();
      assert.ok(
        Math.abs(box.x + box.width / 2 - (panel.x + panel.width / 2)) < 1,
      );
      if (width >= 1024) {
        const photoBox = await photo.boundingBox();
        assert.ok(Math.abs(photoBox.width / width - 0.53) < 0.001);
        assert.equal(photoBox.height, height);
        await photo.evaluate(async (node) => {
          const background = getComputedStyle(node).backgroundImage;
          const url = /url\("([^"]+)"\)/.exec(background)?.[1];
          if (!url) throw new Error('Studio portfolio photograph is missing');
          const image = document.createElement('img');
          image.src = url;
          await image.decode();
        });
      } else {
        assert.equal(await photo.isVisible(), false);
        assert.equal(panel.width, width);
      }
      assert.equal(
        (await page.getByLabel('Studio email address').boundingBox()).height,
        48,
      );
      assert.equal(
        await card.evaluate((node) => getComputedStyle(node).colorScheme),
        'dark',
      );
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      const logo = page.getByRole('img', { name: 'Shree Capture' });
      await logo.evaluate((img) => img.decode());
      assert.ok((await logo.boundingBox()).y < box.y);
      assert.ok(
        (
          await page
            .getByRole('link', { name: 'View public website' })
            .boundingBox()
        ).y >
          box.y + box.height,
      );
      await capture('auth-login-' + width);
    }

    await fitAccess();
    const email = page.getByLabel('Studio email address');
    const password = page.getByLabel('Password', { exact: true });
    await email.fill('owner@example.test');
    await password.fill('wrong-password');
    await button('Show password').click();
    assert.equal(await password.getAttribute('type'), 'text');
    assert.equal(await password.inputValue(), 'wrong-password');
    await button('Hide password').click();
    assert.equal(await password.getAttribute('type'), 'password');
    await button('Sign in').click();
    await page
      .getByRole('alert')
      .filter({ hasText: 'Invalid credentials' })
      .waitFor();
    assert.equal(await password.inputValue(), '');
    await page.getByRole('link', { name: 'Forgot password?' }).click();
    await heading('Forgot password?');
    await fitAccess();
    await capture('auth-forgot-password');
    await email.fill('owner@example.test');
    mailUnavailable = true;
    await button('Email reset link').click();
    await page.getByRole('alert').waitFor();
    assert.equal(await button('Email reset link').isEnabled(), true);
    assert.equal(await email.inputValue(), 'owner@example.test');
    assert.equal(await button('Sending link…').count(), 0);
    mailUnavailable = false;
    await button('Email reset link').click();
    await heading('Check your email');

    for (const [path, title] of [
      ['reset-password', 'Reset password'],
      ['set-password', 'Set password'],
      ['invitations/accept', 'Activate Account'],
    ]) {
      await page.goto(origin + '/studio/' + path + '#token=fixture');
      await heading(title);
      await fitAccess();
      await page
        .getByLabel('New password', { exact: true })
        .fill('test-password-long-enough');
      await page
        .getByLabel('Confirm password', { exact: true })
        .fill('mismatch');
      await button('Show passwords').click();
      assert.equal(
        await page
          .getByLabel('Confirm password', { exact: true })
          .getAttribute('type'),
        'text',
      );
      await button('Hide passwords').click();
      await button(title).click();
      await page
        .getByRole('alert')
        .filter({ hasText: 'The passwords do not match.' })
        .waitFor();
      await capture('auth-' + path.replace('/', '-'));
    }
    setupRequired = true;
    await page.goto(origin + '/studio/setup');
    await heading('Set up your Studio');
    await fitAccess();
    await button('Send setup link').waitFor();
    await capture('auth-account-setup');
    setupRequired = false;
    await page.goto(origin + '/studio/login?next=%2Festimates%2Fnew');
    await email.fill('owner@example.test');
    await password.fill('test-password');
    await button('Sign in').click();
    await page.waitForURL(origin + '/estimates/new');
    await heading('Create Estimate');
  },
);
