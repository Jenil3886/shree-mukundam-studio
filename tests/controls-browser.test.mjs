import assert from 'node:assert/strict';
import { env } from 'node:process';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

test(
  'Studio popups layer above dialogs and preserve keyboard-selected dates and values',
  {
    skip: env.STUDIO_TEST_CHROME
      ? false
      : 'Set STUDIO_TEST_CHROME to a Chrome or Chromium executable.',
  },
  async () => {
    const vite = await createServer({
      server: { host: '127.0.0.1', port: 0, strictPort: true },
      clearScreen: false,
    });
    let browser;
    try {
      await vite.listen(0);
      const address = vite.httpServer.address();
      browser = await chromium.launch({
        executablePath: env.STUDIO_TEST_CHROME,
      });
      for (const [appearance, viewport, timezoneId] of [
        ['light', { width: 1100, height: 720 }, 'America/Los_Angeles'],
        ['dark', { width: 360, height: 640 }, 'Asia/Kolkata'],
      ]) {
        const context = await browser.newContext({ viewport, timezoneId });
        try {
          const page = await context.newPage();
          page.setDefaultTimeout(7000);
          await page.goto(
            `http://127.0.0.1:${address.port}/tests/fixtures/controls.html`,
          );
          await page.locator('html').evaluate((root, mode) => {
            root.dataset.appearance = mode;
          }, appearance);
          await page
            .getByRole('button', { name: 'Open editor' })
            .press('Enter');
          const modal = page.getByRole('dialog', {
            name: 'Edit schedule',
            exact: true,
          });
          const role = modal.getByLabel('Role', { exact: true });
          await role.press('ArrowDown');
          const editor = modal.getByRole('option', { name: 'Editor' });
          await editor.waitFor();
          assert.ok(
            await editor.evaluate((el) => {
              const rect = el.getBoundingClientRect();
              return el.contains(
                el.ownerDocument.elementFromPoint(
                  rect.x + rect.width / 2,
                  rect.y + rect.height / 2,
                ),
              );
            }),
            'the option must be hit-testable above the modal',
          );
          await page.keyboard.press('ArrowDown');
          await page.keyboard.press('Enter');
          assert.match(await role.textContent(), /Editor/);
          assert.ok(
            await role.evaluate((el) => el === el.ownerDocument.activeElement),
          );
          await modal.getByLabel('Client', { exact: true }).press('Enter');
          const search = modal.getByRole('combobox', {
            name: 'Filter options',
          });
          await search.fill('Rohan');
          const matchingId = await modal
            .getByRole('option', { name: 'Isha & Rohan' })
            .getAttribute('id');
          assert.equal(
            await search.getAttribute('aria-activedescendant'),
            matchingId,
          );
          await search.press('Enter');
          const date = modal.getByLabel('Follow-up', { exact: true });
          await date.press('Enter');
          assert.ok(
            await modal
              .getByRole('button', { name: 'Tuesday, 27 February 2024' })
              .isDisabled(),
          );
          await page.keyboard.press('ArrowRight');
          await page.keyboard.press('Enter');
          assert.match(await date.textContent(), /29 Feb 2024/);
          await date.press('Enter');
          await page.keyboard.press('Escape');
          assert.ok(
            await modal.isVisible(),
            'Escape must dismiss the picker without closing the modal',
          );
          assert.ok(
            await date.evaluate((el) => el === el.ownerDocument.activeElement),
          );
          const month = modal.getByLabel('Month', { exact: true });
          await month.press('Enter');
          await modal.getByRole('button', { name: 'Next year' }).click();
          await modal.getByRole('button', { name: 'Jan', exact: true }).click();
          const startTime = modal.getByLabel('Start time', { exact: true });
          assert.match(await startTime.textContent(), /11:30 PM/);
          await startTime.press('Enter');
          const clock = page.locator('.control-popup:popover-open');
          await clock.getByLabel('Hour', { exact: true }).selectOption('12');
          await clock.getByLabel('Minute', { exact: true }).selectOption('0');
          await clock
            .getByLabel('AM or PM', { exact: true })
            .selectOption('PM');
          await clock.getByRole('button', { name: 'Use time' }).click();
          assert.match(await startTime.textContent(), /12:00 PM/);
          await modal.getByRole('button', { name: 'Save schedule' }).click();
          assert.deepEqual(
            JSON.parse(await modal.locator('output').textContent()),
            {
              role: 'editor',
              client: 'second',
              date: '2024-02-29',
              month: '2025-01',
              start: '12:00',
              end: '00:30',
            },
          );
          const opener = page.getByRole('button', { name: 'Open editor' });
          const discard = page.getByRole('dialog', {
            name: 'Discard changes?',
            exact: true,
          });

          await page.keyboard.press('Escape');
          await discard.waitFor();
          await discard.getByRole('button', { name: 'Keep editing' }).click();
          assert.match(await date.textContent(), /29 Feb 2024/);

          await modal
            .getByRole('button', { name: 'Cancel', exact: true })
            .click();
          await discard
            .getByRole('button', { name: 'Discard', exact: true })
            .click();
          await modal.waitFor({ state: 'hidden' });
          assert.ok(
            await opener.evaluate(
              (el) => el === el.ownerDocument.activeElement,
            ),
          );

          await opener.click();
          assert.match(await date.textContent(), /28 Feb 2024/);
          const rect = await modal.boundingBox();
          assert.ok(rect);
          const outside = { x: 2, y: 2 };
          await date.click();
          await page.mouse.click(outside.x, outside.y);
          assert.equal(
            await page.locator('.control-popup:popover-open').count(),
            0,
          );
          assert.ok(
            await modal.isVisible(),
            'first backdrop click closes only the popup',
          );

          await page.mouse.move(rect.x + 6, rect.y + 6);
          await page.mouse.down();
          await page.mouse.move(outside.x, outside.y);
          await page.mouse.up();
          assert.ok(
            await modal.isVisible(),
            'an inside-to-outside drag must not close the dialog',
          );

          await page.mouse.click(outside.x, outside.y);
          await modal.waitFor({ state: 'hidden' });
          await opener.click();
          await startTime.click();
          await clock.getByLabel('Hour', { exact: true }).selectOption('10');
          await clock.getByRole('button', { name: 'Use time' }).click();
          await modal
            .getByRole('button', { name: 'Close', exact: true })
            .click();
          await discard.waitFor();
          await page.keyboard.press('Escape');
          assert.ok(
            await modal.isVisible(),
            'Escape in the discard prompt keeps editing',
          );
          await page.mouse.click(outside.x, outside.y);
          await discard
            .getByRole('button', { name: 'Discard', exact: true })
            .click();
          await modal.waitFor({ state: 'hidden' });
          await opener.click();
          const review = modal.getByRole('button', {
            name: 'Review schedule',
            exact: true,
          });
          await review.click();
          const nested = page.getByRole('dialog', {
            name: 'Review schedule',
            exact: true,
          });
          await nested.waitFor();
          await page.keyboard.press('Escape');
          await nested.waitFor({ state: 'hidden' });
          await review.evaluate((el) => {
            if (el.ownerDocument.activeElement !== el)
              throw new Error('The active parent should regain focus.');
          });

          await review.click();
          await nested
            .getByRole('button', { name: 'Finish and close', exact: true })
            .click();
          await modal.waitFor({ state: 'hidden' });
          assert.ok(
            await opener.evaluate(
              (el) => el.ownerDocument.activeElement === el,
            ),
            'closing both dialogs after a successful action restores the original opener',
          );
        } finally {
          await context.close();
        }
      }
    } finally {
      await browser?.close();
      await vite.close();
    }
  },
);
