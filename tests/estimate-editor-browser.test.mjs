import { setTimeout } from 'node:timers';
/* global window, document, getComputedStyle */
import { env } from 'node:process';
import { URL } from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { crewRoles } from '../src/data/crew.ts';

const { STUDIO_TEST_CHROME: chrome, STUDIO_TEST_ARTIFACTS: output } = env;
const selections = [
  { kind: 'Highlight Film', quantity: '1', duration: '3–5 minutes' },
  { kind: 'Full Video', quantity: '1' },
  { kind: 'Short Video', quantity: '1', duration: '1.5 minutes' },
  { kind: 'Reels', quantity: '3', duration: '30 seconds' },
  { kind: 'Edited Photos', photoCount: '300–400' },
  { kind: 'Photo Album', quantity: '1', size: '12×18 inches', pages: '40' },
].map((item, i) => ({ ...item, id: String(i) }));
const crewRequirements = [
  'candidPhotographer',
  'traditionalPhotographer',
  'cinematographer',
  'traditionalVideographer',
].map((code, i) => ({ code, label: crewRoles[code], quantity: i % 2 ? 1 : 2 }));
const version = {
  number: 1,
  price: 75000,
  extras: 0,
  discount: 0,
  terms: '',
  change: '',
  date: '2027-02-08',
  deliverables: [],
  deliverableSelections: selections,
  events: [
    {
      id: 'ring',
      name: 'Ring ceremony',
      date: '2027-02-08',
      venue: 'Garden Hall, Surat',
      start: '09:00',
      end: '16:00',
      coverage: ['Photography', 'Video'],
      crewRequirements,
      crew: [],
    },
  ],
};
const quotation = {
  id: 'short-quotation',
  templateVersion: 2,
  crewLayout: 1,
  kind: 'Estimate / Quotation',
  number: 'EST-001',
  date: version.date,
  client: { name: 'Mira & Dev', phone: '', couple: '', address: '' },
  studio: {
    name: 'Shree Capture',
    email: 'studio@example.test',
    address: 'Surat',
    contacts:
      'Jenil Gajera: +91 63511 95084 · Darshan Gajera: +91 99041 13173 · Prince Gajera: +91 83479 97413',
  },
  events: [
    ...version.events,
    {
      id: 'reception',
      name: 'Reception',
      date: '2027-02-08',
      venue: '',
      start: '',
      end: '',
      coverage: ['Photography'],
      crewRequirements: [],
      crew: [],
    },
  ],
  deliverables: [
    '1 Highlight Film',
    '1 Full Video',
    '1 Short Video',
    '3 Reels',
    '200 Edited Photos',
  ],
  rows: [
    { label: 'Package', value: version.price },
    { label: 'Extras', value: 0 },
    { label: 'Discount', value: 0 },
  ],
  total: version.price,
  received: 0,
  note: 'Version 1',
  validUntil: '2027-02-15',
};
const singleEventQuotation = {
  ...quotation,
  id: 'single-event-quotation',
  events: [
    {
      ...version.events[0],
      crewRequirements: [
        ...crewRequirements,
        {
          code: 'photographyAssistant',
          label: 'Photography Assistant',
          quantity: 0,
        },
      ],
    },
  ],
  deliverables: [
    '1 Highlight Film · 3 minutes',
    '1 Photo Album · 12×18 inches · 40 pages',
    'On-site photo selection',
  ],
};
const longQuotation = {
  ...quotation,
  id: 'long-quotation',
  number: 'EST-002',
  events: Array.from({ length: 52 }, (_, i) => ({
    ...version.events[0],
    id: 'event-' + i,
    name: 'Wedding event ' + (i + 1),
  })),
};
const otherDocuments = [
  { id: 'booking-order', kind: 'Booking Order Form' },
  { id: 'final-bill', kind: 'Final Bill' },
  { id: 'client-invoice', kind: 'Invoice', financial: true },
  { id: 'payment-receipt', kind: 'Payment Receipt', financial: true },
  {
    id: 'final-payment-receipt',
    kind: 'Payment Receipt',
    financial: true,
    receiptType: 'FinalReceipt',
  },
  { id: 'editing-invoice', kind: 'Invoice', financial: true, jobId: 'job-1' },
  { id: 'client-statement', kind: 'Client Statement', financial: true },
].map((document) => ({ ...quotation, ...document, note: '' }));
const salarySlip = {
  id: 'salary-slip',
  title: 'Salary Slip',
  number: 'SAL-001',
  studio: quotation.studio,
  member: 'Example team member',
  phone: '',
  date: quotation.date,
  method: 'Bank transfer',
  rows: [{ label: 'Monthly salary', amount: 25000 }],
  amount: 25000,
  paid: 25000,
  approved: 25000,
  outstanding: 0,
  credit: 0,
  earned: 25000,
};
const shoot = {
  ...version.events[0],
  id: 'date-only',
  clientId: 'client',
  start: '',
  end: '',
};
const booking = {
  id: 'booking',
  clientId: 'client',
  estimateId: 'estimate',
  version: 1,
  total: 75000,
  events: [shoot],
  deliverables: [],
  status: 'Confirmed',
  milestones: [{ id: 'advance', label: 'Booking Advance', amount: 25000 }],
  activity: [],
  orderId: 'booking-order',
  date: version.date,
};
const assignment = {
  _id: 'assignment',
  revision: 1,
  scope: { kind: 'booking', projectId: booking.id, eventId: shoot.id },
  role: 'Candid Photographer',
  project: 'Ring ceremony',
  status: 'Vacant',
  leadMinutes: 0,
  responsibilities: '',
  history: [],
  intervals: [
    {
      eventId: shoot.id,
      name: shoot.name,
      start: shoot.date,
      end: shoot.date,
      venue: shoot.venue,
      allDay: true,
    },
  ],
};
const member = {
  id: 'member',
  name: 'Example Team Member',
  active: true,
  type: 'Internal',
  roles: ['Candid Photographer'],
  skills: [],
  phone: '',
  email: 'member@example.test',
  unavailable: [],
  joined: version.date,
  revision: 1,
  day: version.date,
  rosterName: 'Example Team Member',
  availability: 'Available',
  ambiguous: false,
  work: [],
};
const editingJob = {
  _id: 'job',
  id: 'job',
  revision: 1,
  ref: 'EDIT-001',
  name: 'Reception film',
  clientId: 'client',
  client: 'Mira & Dev',
  due: '',
  nextDue: '',
  priority: 'Normal',
  external: '',
  brief: '',
  stage: 'In editing',
  state: 'Active',
  created: version.date,
  overdue: false,
  quantity: 0,
  completed: 0,
  outputs: [],
  tasks: [],
  history: [],
  progress: [],
  scope: [],
  editors: [],
  unassigned: true,
};
const records = {
  revision: 1,
  data: {
    settings: { packages: [], team: [] },
    clients: [
      { id: 'client', name: 'Mira & Dev', phone: '', couple: '', address: '' },
    ],
    quotes: [
      {
        id: 'estimate',
        number: 'EST-001',
        clientId: 'client',
        versions: [version],
      },
    ],
    bookings: [booking],
    expenses: [],
    payments: [],
    documents: [
      quotation,
      singleEventQuotation,
      longQuotation,
      ...otherDocuments,
    ],
    leads: [],
    shoots: [],
  },
};
test(
  'estimate editor keeps rows aligned and preserves prior values across themes and widths',
  { skip: !chrome },
  async (t) => {
    const vite = await createServer({
      server: { host: '127.0.0.1', port: 0, strictPort: true },
      clearScreen: false,
    });
    t.after(() => vite.close());
    await vite.listen(0);
    const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
    const browser = await chromium.launch({ executablePath: chrome });
    t.after(() => browser.close());
    const page = await browser.newPage({ colorScheme: 'dark' });
    page.setDefaultTimeout(5000);
    const expiresAt = new Date(Date.now() + 3600000).toISOString();
    let saved;
    let command;
    let role = 'owner';
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (!url.pathname.startsWith('/api/')) return route.continue();
      if (url.pathname.endsWith('/session'))
        return route.fulfill({
          json: {
            authenticated: true,
            role,
            email: 'owner@example.test',
            expiresAt,
          },
        });
      if (
        url.pathname.endsWith('/reports') &&
        url.searchParams.get('view') === 'overview'
      )
        return route.fulfill({
          json: {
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
          },
        });
      if (url.pathname.endsWith('/clients/options'))
        return route.fulfill({
          json: { items: records.data.clients, next: null },
        });
      if (url.pathname.endsWith('/clients'))
        return route.fulfill({
          json: {
            revision: 1,
            next: null,
            items: records.data.clients.map((client) => ({
              ...client,
              bookingCount: 0,
              receivedPaise: 0,
              outstandingPaise: 0,
            })),
          },
        });
      if (url.pathname.endsWith('/clients/client'))
        return route.fulfill({
          json: {
            revision: 1,
            client: records.data.clients[0],
            bookings: [],
            estimates: [],
            jobs: { items: [], total: 0 },
            counts: { bookings: 0, estimates: 0 },
            account: {
              projects: [],
              documents: [],
              events: [],
              payments: [],
              counts: { projects: 0, payments: 0, invoices: 0, events: 0 },
              totals: {
                paid: 0,
                advances: 0,
                agreed: 0,
                receivable: 0,
                billed: 0,
                unbilled: 0,
                visible: 0,
              },
            },
          },
        });
      if (
        url.pathname.endsWith('/billing') &&
        url.searchParams.get('view') === 'legacy'
      )
        return route.fulfill({
          json: {
            items: [],
            total: 0,
            cash: 0,
            vendor: 0,
            overhead: 0,
            direct: 0,
            completedValue: 0,
            revision: 1,
          },
        });
      if (
        url.pathname.endsWith('/billing') &&
        url.searchParams.get('view') === 'expenses'
      )
        return route.fulfill({
          json: {
            revision: 1,
            total: 0,
            data: {
              expenses: [],
              jobs: [],
              clients: [],
              bookings: [],
              documents: [],
              totals: { direct: 0, overhead: 0, due: 0 },
            },
          },
        });
      if (
        url.pathname.endsWith('/records') ||
        url.pathname.includes('/operations/') ||
        url.pathname.includes('/sales/') ||
        url.searchParams.get('view') === 'preview'
      )
        return route.fulfill({ json: records });
      if (url.pathname.endsWith('/team-payments/salary-slip'))
        return route.fulfill({ json: salarySlip });
      if (url.pathname.endsWith('/commands')) {
        command = route.request().postDataJSON().command;
        saved = command.version;
        return route.fulfill({
          json: { ...records, result: { id: 'estimate' } },
        });
      }
      const endpoint = url.pathname.replace(/^\/api\/(workspace\/)?/, '');
      const fixtures = {
        photos: [
          {
            id: 'home:hero',
            src: '/brand/favicon.png',
            width: 48,
            height: 48,
            alt: 'Portfolio photo',
            crop: 'center',
            revision: 0,
          },
        ],
        'assignments/schedule': { items: [assignment], members: [] },
        'assignments/project/booking': { items: [assignment] },
        assignments: {
          items: [assignment],
          total: 26,
          roles: [assignment.role],
          projects: [],
        },
        'assignments/assignment': assignment,
        editing: { total: 1, counts: {}, items: [editingJob], services: [] },
        'editing/job': editingJob,
        'editing/calendar': { deadlines: [] },
        members: {
          total: 1,
          items: [member],
          roles: member.roles,
          date: version.date,
        },
        'members/member': member,
        'members/catalogue': [
          { kind: 'role', label: 'Manager' },
          {
            kind: 'skill',
            label: 'Candid Photography',
            profession: 'Candid Photographer',
          },
          { kind: 'skill', label: 'Lighting' },
        ],
        reports: { projects: [], cash: [], expenses: [], costs: [] },
        billing: {
          projects: [],
          payments: [],
          revision: 1,
          documents: [],
          events: [],
        },
        'team-payments': {
          pageInfo: {
            metrics: [],
            n: 0,
            last: 0,
            current: 0,
            roles: [],
            statuses: [],
            projects: [],
            labels: [],
            numbers: [],
          },
          version: '1',
          units: [],
          categories: [],
          arrangements: [],
          members: [],
          rates: [],
          rows: [],
          payments: [],
          events: [],
        },
        'team/directory': { items: [], total: 0, inviteAdmins: true },
        'team/members': [],
        'team/invitations': [],
        'team/sessions': [],
        audit: { total: 0, types: [], items: [] },
      };
      return Object.hasOwn(fixtures, endpoint)
        ? route.fulfill({ json: fixtures[endpoint] })
        : route.fulfill({
            status: 404,
            json: { message: 'Fixture not found' },
          });
    });
    const field = (name) => page.getByLabel(name, { exact: true });
    const button = (name) => page.getByRole('button', { name, exact: true });
    const footer = page.locator('.builder-footer');
    const next = () => button('Continue').click();
    const addRole = async (name) => {
      await field('Add crew role').click();
      await page.getByRole('option', { name, exact: true }).click();
    };
    const quantity = field('Event 1 Candid Photographer quantity');
    const scroll = async (selector) =>
      page
        .locator(selector)
        .evaluate((el) =>
          window.scrollBy(0, el.getBoundingClientRect().top - 16),
        );
    const capture = async (name) => {
      if (output)
        await page.screenshot({
          path: join(output, name + '.png'),
          animations: 'disabled',
        });
    };
    await page.setViewportSize({ width: 1480, height: 1000 });
    await page.goto(origin + '/estimates/new');
    await page
      .getByRole('heading', { name: 'Create Estimate', exact: true })
      .waitFor();
    assert.equal(await page.getByLabel(/What changed/).count(), 0);
    assert.equal(
      await page.getByRole('link', { name: 'Version History' }).count(),
      0,
    );
    await field('Client name').fill('New Client');
    await next();
    await button('Edit Event').click();
    await field('Event name').fill('Reception');
    await field('Date').click();
    await button('Today').click();
    await addRole('Drone Operator');
    assert.equal(await field('Drone').isChecked(), true);
    await button('Done').click();
    await next();
    await field('Highlight Film').check();
    await next();
    await field('Combined package price (₹)').fill('24000');
    await field('Other extras (₹)').fill('1000');
    await field('Discount (₹)').fill('500');
    assert.match(await footer.innerText(), /24,500/);
    await next();
    await page.evaluate(() => window.scrollTo(0, 0));
    await capture('create-estimate');
    await button('Save Estimate').click();
    await page.waitForURL(origin + '/estimates/estimate');
    assert.equal(command.id, undefined);
    assert.equal(saved.number, 1);
    assert.equal(saved.price + saved.extras - saved.discount, 24500);
    assert.deepEqual(saved.deliverables, ['1 Highlight Film']);
    assert.equal(saved.events[0].crewRequirements[0].quantity, 1);
    assert.match(saved.events[0].date, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(saved.events[0].start, '');
    assert.equal(saved.events[0].end, '');
    saved = undefined;

    await page.goto(origin + '/estimates/estimate/edit');
    await next();
    await button('Edit Event').click();
    await quantity.waitFor();
    await page.evaluate(() => document.fonts.ready);
    await capture('edit-estimate');
    for (const [theme, width] of [
      ['dark', 1920],
      ['dark', 1480],
      ['light', 1366],
      ['light', 1024],
      ['dark', 768],
      ['dark', 390],
      ['light', 360],
      ['dark', 320],
    ]) {
      await page.setViewportSize({ width, height: width > 1000 ? 1040 : 844 });
      await page.evaluate((value) => {
        document.documentElement.dataset.appearance = value;
      }, theme);
      // Let container queries settle after resizing before measuring the crew grid.
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            window.requestAnimationFrame(() =>
              window.requestAnimationFrame(() => resolve()),
            ),
          ),
      );
      await scroll('#estimate-events');
      if (width === 1480 || width === 1366 || width === 390)
        await capture('editor-' + theme + '-' + width);
      if ([1920, 768, 390].includes(width)) {
        await button('Done').click();
        await next();
        await scroll('#estimate-deliverables');
        await capture('deliverables-' + width);
        await button('Events & Coverage').click();
        await button('Edit Event').click();
      }
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      const roles = await page
        .locator('.crew-option')
        .evaluateAll((rows) =>
          rows.map((node) => node.getBoundingClientRect().x),
        );
      const eventWidth = await page
        .locator('#estimate-events')
        .evaluate((el) => {
          const style = getComputedStyle(el);
          return (
            el.getBoundingClientRect().width -
            parseFloat(style.paddingLeft) -
            parseFloat(style.paddingRight)
          );
        });
      assert.equal(roles[0] !== roles[1], eventWidth >= 490);
      const footerBox = await footer.boundingBox();
      assert.ok(footerBox.width <= width);
      await button('Done').click();
      await next();
      const grid = await page.locator('.output-grid').evaluate((el) => {
        const container = el.closest('#estimate-deliverables');
        const bounds = container.getBoundingClientRect();
        const style = getComputedStyle(container);
        return {
          fits: el.scrollWidth <= el.clientWidth + 1,
          width:
            bounds.width -
            parseFloat(style.paddingLeft) -
            parseFloat(style.paddingRight),
          columns: getComputedStyle(el).gridTemplateColumns.split(' ').length,
        };
      });
      assert.ok(grid.fits);
      assert.equal(grid.columns, grid.width >= 490 ? 2 : 1);
      await button('Events & Coverage').click();
      await button('Edit Event').click();
    }
    const droneQuantity = field('Event 1 Drone Operator quantity');
    assert.equal(await droneQuantity.count(), 0);
    await addRole('Drone Operator');
    assert.equal(await droneQuantity.inputValue(), '1');
    assert.equal(await field('Drone').isChecked(), true);
    await droneQuantity.fill('0');
    assert.equal(await field('Drone').isChecked(), true);
    assert.match(
      await page
        .getByRole('status')
        .filter({ hasText: 'No matching crew' })
        .innerText(),
      /Drone/,
    );
    await field('Drone').uncheck();
    assert.equal(await field('End date').count(), 0);
    await field('Multi-day event').check();
    await field('End date').click();
    await page.getByRole('button', { name: /choose month and year/ }).click();
    const months = page.getByRole('group', { name: /^Months in / });
    const year = Number(
      (await months.getAttribute('aria-label')).split(' ').at(-1),
    );
    for (let index = 0; index < Math.abs(2027 - year); index++)
      await button(year < 2027 ? 'Next year' : 'Previous year').click();
    await months.getByRole('button', { name: /^Feb/ }).click();
    await page.getByRole('button', { name: /\b9 February 2027$/ }).click();
    await button('Increase Event 1 Candid Photographer').click();
    await button('Done').click();
    assert.match(
      await page.locator('article.estimate-event').innerText(),
      /7 crew positions/,
    );
    await next();
    const deliverables = page.locator('#estimate-deliverables');
    assert.equal(
      await deliverables.getByRole('checkbox', { checked: true }).count(),
      6,
    );
    assert.equal(
      await page
        .locator('#estimate-deliverables input:not([type="checkbox"])')
        .count(),
      10,
    );
    assert.equal(
      await deliverables
        .locator('select, [role="combobox"], [aria-label*="duration" i]')
        .count(),
      4,
    );
    assert.equal(await field('Highlight Film resolution').count(), 0);
    assert.equal(await field('Reels duration').count(), 0);
    assert.doesNotMatch(
      await deliverables.innerText(),
      /based on event coverage/i,
    );
    assert.equal(await field('Photo count').inputValue(), '300–400');
    await field('Wedding Album').uncheck();
    await field('Instagram Reels').uncheck();
    await field('Edited Photographs').uncheck();
    for (const name of [
      'Album size',
      'Album page count',
      'Photo Album quantity',
      'Reels quantity',
      'Photo count',
    ]) {
      assert.equal(await field(name).count(), 0);
    }
    for (const name of [
      'Instagram Reels',
      'Wedding Album',
      'Edited Photographs',
    ])
      assert.equal(await field(name).isChecked(), false);
    await page.setViewportSize({ width: 1480, height: 900 });
    await scroll('#estimate-deliverables');
    await capture('selected-only');
    await field('Edited Photographs').check();
    await field('Instagram Reels').check();
    await field('Wedding Album').check();
    assert.equal(await field('Reels quantity').inputValue(), '3');
    assert.equal(await field('Photo count').inputValue(), '300–400');
    assert.equal(await field('Album size').inputValue(), '12×18 inches');
    assert.equal(await field('Album page count').inputValue(), '40');
    await field('Short Video quantity').fill('0');
    await next();
    await page
      .getByRole('alert')
      .filter({ hasText: /enter 1 or more/i })
      .waitFor();
    assert.equal(saved, undefined);
    await field('Short Video quantity').fill('2');
    await button('Add Custom Deliverable').click();
    await field('Custom deliverable 1').fill('Private online gallery');
    await next();
    await page.getByLabel(/What changed/).fill('Updated film coverage');
    assert.match(await footer.innerText(), /75,000/);
    await next();
    await button('Save Revision').click();
    await page.waitForURL(origin + '/estimates/estimate');
    assert.equal(saved.price, 75000);
    assert.equal(saved.events[0].endDate, '2027-02-09');
    assert.equal(
      saved.events[0].crewRequirements.some(
        (row) => row.code === 'droneOperator',
      ),
      false,
    );
    assert.equal(command.id, 'estimate');
    assert.ok(saved.deliverables.includes('2 Short Video'));
    assert.ok(saved.deliverables.includes('Private online gallery'));
    assert.ok(saved.deliverables.includes('1 Full Video'));
    assert.doesNotMatch(
      saved.deliverables.join(' '),
      /minutes|seconds|based on event coverage/i,
    );
    for (const row of selections) {
      const next = saved.deliverableSelections.find(
        (item) => item.id === row.id,
      );
      const expected = { ...row };
      delete expected.duration;
      if (row.kind === 'Short Video') expected.quantity = '2';
      assert.deepEqual(next, expected);
    }
    records.data.quotes[0].versions[0].events.push({
      ...version.events[0],
      id: 'reception',
      name: 'Reception',
      crewRequirements: [
        {
          code: 'droneOperator',
          label: crewRoles.droneOperator,
          quantity: 1,
        },
      ],
    });
    records.data.documents.push({
      ...quotation,
      id: 'issued-estimate',
      estimateId: 'estimate',
      note: 'Version 1 · Terms',
      kind: 'Estimate / Quotation',
      events: records.data.quotes[0].versions[0].events,
      total: 80000,
      paymentSchedule: [
        {
          id: 'deposit',
          label: 'Reservation deposit',
          amount: 20000,
          percentage: 25,
        },
        { id: 'handover', label: 'On image handover', amount: 60000 },
      ],
    });
    await page.reload();
    await page.evaluate(() => {
      document.documentElement.dataset.appearance = 'dark';
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await button('Record Client Acceptance').click();
    const bookingDialog = page.getByRole('dialog', {
      name: 'Record Client Acceptance',
    });
    await bookingDialog.waitFor();
    assert.match(await bookingDialog.innerText(), /EST-001 · Version 1/);
    assert.match(await bookingDialog.innerText(), /Booking amount/);
    assert.match(await bookingDialog.innerText(), /Required crew\s+7/);
    assert.equal(
      await bookingDialog.locator('.booking-confirm-event').count(),
      2,
    );
    assert.equal(
      await bookingDialog.locator('.booking-confirm-event li').count(),
      5,
    );
    assert.match(await bookingDialog.innerText(), /Reception/);
    assert.match(
      await bookingDialog.innerText(),
      /Reservation deposit\s+25%\s+₹20,000/,
    );
    assert.match(
      await bookingDialog.innerText(),
      /On image handover\s+—\s+₹60,000/,
    );
    assert.equal(await bookingDialog.getByRole('textbox').count(), 0);
    await page.evaluate(() => window.scrollTo(0, 0));
    await capture('confirm-booking-desktop');
    await page.setViewportSize({ width: 390, height: 844 });
    await capture('confirm-booking-mobile');
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      390,
    );
    const dialogScroll = await bookingDialog.evaluate((element) => ({
      scrollable: element.scrollHeight > element.clientHeight,
      height: element.clientHeight,
      viewport: window.innerHeight,
    }));
    assert.ok(dialogScroll.height <= dialogScroll.viewport);
    await bookingDialog.evaluate(
      (element) => (element.scrollTop = element.scrollHeight),
    );
    assert.equal(
      await bookingDialog
        .getByRole('button', { name: 'Record Client Acceptance', exact: true })
        .isVisible(),
      true,
    );
    await page
      .getByRole('checkbox', { name: /I confirmed that the client/ })
      .check();
    await bookingDialog
      .getByRole('button', { name: 'Record Client Acceptance', exact: true })
      .click();
    assert.equal(command.type, 'quote.accept');
    assert.equal(command.recordOnly, true);
    await t.test(
      'member profile opens read-only and the skill picker protects keyboard edits',
      async () => {
        // Make the profile paint before its catalogue so keyboard readiness is deterministic.
        await page.route(
          '**/members/catalogue',
          async (route) => {
            await new Promise((resolve) => setTimeout(resolve, 300));
            await route.fallback();
          },
          { times: 1 },
        );
        await page.goto(origin + '/team-members/member');
        await page.getByRole('button', { name: 'Edit Profile' }).waitFor();
        assert.equal(
          await page.getByLabel('Full name', { exact: true }).count(),
          0,
        );
        await page.getByRole('button', { name: 'Edit Profile' }).click();
        await page
          .getByRole('button', { name: 'Remove Candid Photography' })
          .waitFor();
        await page
          .getByRole('button', { name: 'Skills & Specializations' })
          .press('ArrowDown');
        const field = page.getByRole('combobox', { name: 'Search skills' });
        await field.fill('lighting');
        await field.press('Enter');
        await field.press('Escape');
        await page.getByRole('button', { name: 'Remove Lighting' }).waitFor();
        await page.getByRole('button', { name: 'Cancel', exact: true }).click();
        await page
          .getByRole('button', { name: 'Discard', exact: true })
          .click();
        await page.getByRole('button', { name: 'Edit Profile' }).waitFor();
      },
    );
    await t.test(
      'discard confirmation preserves focus and edits across keyboard and mobile touch',
      async () => {
        const edit = button('Edit Profile');
        const close = page
          .getByRole('dialog', { name: 'Edit team member' })
          .getByRole('button', { name: 'Close', exact: true });
        const input = field('Full name');
        const keep = button('Keep editing');
        const discard = button('Discard');
        await page.setViewportSize({ width: 1280, height: 900 });
        await edit.click();
        await input.fill('Unsaved keyboard edit');
        await input.press('Escape');
        await keep.waitFor();
        assert.equal(
          await keep.evaluate((el) => el === document.activeElement),
          true,
        );
        await keep.press('Enter');
        assert.equal(await input.inputValue(), 'Unsaved keyboard edit');
        assert.equal(
          await input.evaluate((el) => el === document.activeElement),
          true,
        );
        await input.press('Escape');
        await discard.press('Enter');
        await edit.waitFor();
        const browserInput = await page.context().newCDPSession(page);
        await page.setViewportSize({ width: 390, height: 750 });
        await browserInput.send('Emulation.setTouchEmulationEnabled', {
          enabled: true,
        });
        const tap = async (locator) => {
          await locator.scrollIntoViewIfNeeded();
          const rect = await locator.boundingBox();
          assert.ok(rect);
          const touchPoints = [
            { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 },
          ];
          await browserInput.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints,
          });
          await browserInput.send('Input.dispatchTouchEvent', {
            type: 'touchEnd',
            touchPoints: [],
          });
        };
        try {
          await tap(edit);
          await input.fill('Unsaved touch edit');
          await tap(close);
          await tap(keep);
          assert.equal(await input.inputValue(), 'Unsaved touch edit');
          await tap(close);
          await tap(discard);
          await edit.waitFor();
          await tap(edit);
          assert.notEqual(await input.inputValue(), 'Unsaved touch edit');
          await tap(close);
          await edit.waitFor();
        } finally {
          await browserInput.send('Emulation.setTouchEmulationEnabled', {
            enabled: false,
          });
          await browserInput.detach();
        }
      },
    );
    await t.test(
      'shoot calendar keeps complete weeks, IST navigation, staged filters and date-only events',
      async () => {
        const pattern = '**/operations/calendar**';
        const date = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Kolkata',
        }).format(new Date());
        const sample = {
          ...records,
          data: {
            ...records.data,
            settings: { ...records.data.settings, team: [member] },
            bookings: [],
            shoots: [
              { ...shoot, date },
              {
                ...shoot,
                date,
                id: 'second',
                name: 'Portraits',
                start: '09:00',
                end: '10:30',
                crew: [member.name],
              },
              { ...shoot, date, id: 'third', name: 'Ceremony' },
            ],
          },
        };
        const button = (name) =>
          page.getByRole('button', { name, exact: true });
        const grid = page.locator('.shoot-grid');
        await page.route(pattern, (r) => r.fulfill({ json: sample }));
        try {
          await page.setViewportSize({ width: 1440, height: 960 });
          await page.goto(origin + '/calendar');
          const today = grid.locator('[aria-current=date]');
          await today.waitFor();
          assert.equal(await today.getAttribute('aria-pressed'), 'true');
          assert.equal((await grid.locator('.shoot-cell').count()) % 7, 0);
          assert.equal(
            await grid.locator('.shoot-cell[data-outside=false]').count(),
            new Date(
              Date.UTC(+date.slice(0, 4), +date.slice(5, 7), 0),
            ).getUTCDate(),
          );
          await page.locator('.shoot-more').click();
          const dialog = page.getByRole('dialog');
          assert.equal(await dialog.locator('.shoot-item').count(), 3);
          assert.doesNotMatch(
            await dialog.locator('a[href$="/date-only"]').innerText(),
            /\d\d:\d\d|All day/,
          );
          assert.match(
            await dialog.locator('a[href$="/second"]').innerText(),
            /09:00/,
          );
          await page.keyboard.press('Escape');
          await button('Next month').click();
          await button('Previous month').click();
          await page.locator('.shoot-month .control-trigger').click();
          await button('Next year').click();
          await button('Feb').click();
          assert.match(
            await page.locator('.shoot-month').innerText(),
            new RegExp('February ' + (+date.slice(0, 4) + 1)),
          );
          await button('Today').click();
          await today.waitFor();
          await page.setViewportSize({ width: 390, height: 844 });
          const agenda = page.locator('.shoot-selected .shoot-item');
          await agenda.first().waitFor();
          await button('Filters').click();
          await button('Member').click();
          await page.getByRole('option', { name: member.name }).click();
          await button('Work type').click();
          await page.getByRole('option', { name: 'Standalone shoot' }).click();
          assert.equal(await agenda.count(), 3);
          await button('Apply Filters').click();
          await button('Filters 2').waitFor();
          assert.equal(await agenda.count(), 1);
          await button('Filters 2').click();
          await dialog.getByRole('button', { name: 'Clear All' }).click();
          await button('Apply Filters').click();
          assert.equal(await agenda.count(), 3);
          await button('Add Shoot').click();
          await dialog.getByText('Start time (optional)').waitFor();
          await page.keyboard.press('Escape');
          const untimedShoot = agenda.filter({ hasText: shoot.name });
          assert.equal(
            await untimedShoot.getAttribute('href'),
            '/calendar/date-only',
          );
          await untimedShoot.click();
          await page.waitForURL(origin + '/calendar/date-only');
          await page
            .getByRole('heading', { name: shoot.name, exact: true })
            .waitFor();
        } finally {
          await page.unroute(pattern);
        }
      },
    );
    await t.test(
      'owner financial dashboard separates cash, closing periods and balances',
      async () => {
        const pattern = '**/workspace/reports?view=summary&**';
        const project = {
          id: 'sample',
          kind: 'Photography',
          name: 'Sample project',
          client: 'Sample client',
          date: '2001-01-01',
          value: 0,
          billed: 0,
          paid: 0,
          due: 10000,
          receivable: 0,
          credit: 0,
          extra: 0,
          discount: 0,
          vendor: 5000,
          incurred: 5000,
          committed: 5000,
          teamDue: 0,
          cash: 0,
          projected: -5000,
          profit: -5000,
          reasons: ['Verify staffing'],
        };
        const fixture = {
          projects: [project],
          costs: [],
          expenses: [
            {
              project: 'sample',
              total: 5000,
              due: 5000,
              category: 'Rent',
              date: '2001-02-01',
              vendor: 'Test',
            },
          ],
          cash: [
            {
              project: 'advance',
              date: '2001-02-02',
              type: 'Client',
              amount: 2000,
              label: 'Advance',
            },
          ],
        };
        const button = (name) =>
          page.getByRole('button', { name, exact: true });
        const amounts = () => page.locator('.pl-kpis strong').allTextContents();
        await page.route(pattern, (r) => {
          const params = new URL(r.request().url()).searchParams;
          const kind = params.get('kind');
          const start = params.get('start');
          const end = params.get('end');
          const portfolio = kind === 'Editing' ? [] : fixture.projects;
          const closed = start ? [] : portfolio;
          const costs = closed.length ? 5000 : 0;
          const collections = !start && kind === 'Combined' ? 2000 : 0;
          const totals = {
            revenue: 0,
            vendor: costs,
            team: 0,
            overhead: 0,
            expenses: costs,
            profit: -costs,
            cash: collections,
            collections,
          };
          const yearly = params.get('period') === 'year';
          const series =
            yearly && closed.length
              ? [{ period: '2001', ...totals }]
              : [
                  ...(closed.length
                    ? [
                        {
                          period: '2001-01',
                          ...totals,
                          cash: 0,
                          collections: 0,
                        },
                      ]
                    : []),
                  ...(collections
                    ? [
                        {
                          period: '2001-02',
                          ...totals,
                          vendor: 0,
                          expenses: 0,
                          profit: 0,
                        },
                      ]
                    : []),
                ];
          return r.fulfill({
            json: {
              report: fixture,
              kind,
              start,
              end,
              summary: {
                totals,
                series,
                portfolio,
                closed,
                review: portfolio.length,
                balances: {
                  due: portfolio.length ? 10000 : 0,
                  receivable: 0,
                  credit: 0,
                  team: 0,
                  pending: 0,
                  vendor: portfolio.length ? 5000 : 0,
                  clientAdvance: kind === 'Combined' ? 2000 : 0,
                  teamAdvance: 0,
                },
                revenue: [],
                teamCategories: [],
                vendorCategories: [],
                cash: collections ? fixture.cash : [],
                earned: [],
                direct: [],
                overhead: [],
                unmatched: [],
                expenses: [],
              },
            },
          });
        });
        const waitForUpdate = () =>
          page.locator('.pl-kpis[aria-busy="false"]').waitFor();
        try {
          await page.goto(origin + '/profit-loss');
          await page.locator('.pl-review').waitFor();
          assert.deepEqual(await amounts(), ['₹0', '₹50', '-₹50', '₹20']);
          const balances = await page.locator('.pl-balances').innerText();
          assert.match(balances, /₹100/);
          const projectRow = page
            .locator('tr')
            .filter({ has: button('View details for Sample project') });
          assert.match(
            await projectRow.locator('td').nth(5).textContent(),
            /—$/,
          );
          await page.locator('.pl-review summary').click();
          await page.getByText(/Sample project · Verify staffing/).waitFor();
          await button('Yearly').click();
          await waitForUpdate();
          assert.equal(await page.locator('.pl-plot button').count(), 1);
          await page.locator('.pl-plot button').first().focus();
          await page.locator('.pl-tooltip').waitFor();
          await page.keyboard.press('Escape');
          await button('Filters').click();
          await button('Financial review').click();
          await page.getByRole('option', { name: 'Needs review' }).click();
          await button('Apply Filters').click();
          await button('View details for Sample project').click();
          await page.getByText('Projected profit', { exact: true }).waitFor();
          await button('Editing').click();
          await page
            .getByText('No financial activity for this period.')
            .waitFor();
          assert.equal(await page.locator('.pl-review').count(), 0);
          await button('Photography').click();
          await waitForUpdate();
          assert.deepEqual(await amounts(), ['₹0', '₹50', '-₹50', '₹0']);
          await button('Overview').click();
          await button('Reporting period').click();
          await page.getByRole('option', { name: 'Custom range' }).click();
          await button('From date').click();
          await button('Today').click();
          await waitForUpdate();
          assert.deepEqual(await amounts(), ['₹0', '₹0', '₹0', '₹0']);
          assert.equal(
            await page.locator('.pl-balances').innerText(),
            balances,
          );
          await button('Legacy Photography').click();
          await page.getByText('← Integrated report').click();
          await button('Refresh report').click();
          await page.locator('.pl-review').waitFor();
        } finally {
          await page.unroute(pattern);
        }
      },
    );
    await t.test(
      'assignment toolbar debounces, stages, validates, and restores filters',
      async () => {
        const requests = [];
        const observe = (req) => {
          const url = new URL(req.url());
          if (url.pathname.endsWith('/workspace/assignments'))
            requests.push(url);
        };
        page.on('request', observe);
        try {
          await page.goto(origin + '/assignments?page=2&size=10&view=Upcoming');
          const row = page.locator('a.work-row').first();
          await row.waitFor();
          const click = (name) =>
            page.getByRole('button', { name, exact: true }).click();
          const params = () => new URL(page.url()).searchParams;
          const search = page.getByRole('searchbox', {
            name: 'Search assignments',
          });
          const count = requests.length;
          const waitForList = () =>
            page.waitForResponse((r) =>
              new URL(r.url()).pathname.endsWith('/workspace/assignments'),
            );
          const searched = waitForList();
          await search.pressSequentially('ring', { delay: 20 });
          await searched;
          await page.waitForURL((url) => url.searchParams.get('q') === 'ring');
          await row.waitFor();
          assert.equal(requests.length, count + 1);
          assert.equal(params().has('page'), false);
          const drawer = page.getByRole('dialog', { name: 'Filters' });
          await click('Filters');
          await drawer.waitFor();
          await page.keyboard.press('Shift+Tab');
          assert.equal(
            await page.evaluate(() => document.activeElement.textContent),
            'Apply Filters',
          );
          await page.keyboard.press('Tab');
          assert.equal(
            await page.evaluate(() =>
              document.activeElement.getAttribute('aria-label'),
            ),
            'Close filters',
          );
          await page.keyboard.press('Escape');
          await drawer.waitFor({ state: 'hidden' });
          assert.equal(
            await page.evaluate(() =>
              document.activeElement.getAttribute('aria-expanded'),
            ),
            'false',
          );
          await click('Filters');
          await click('Status');
          await page.getByRole('option', { name: 'Confirmed' }).click();
          await page.setViewportSize({ width: 320, height: 568 });
          await click('From');
          assert.ok(
            await page
              .locator(':popover-open .picker-footer')
              .evaluate((footer) => {
                const frame = footer
                  .closest('[popover]')
                  .getBoundingClientRect();
                return (
                  footer.getBoundingClientRect().bottom <= frame.bottom &&
                  frame.bottom <= window.innerHeight
                );
              }),
          );
          await page
            .locator(':popover-open .picker-cell')
            .filter({ hasText: /^20$/ })
            .click();
          await click('To');
          await page
            .locator(':popover-open .picker-cell')
            .filter({ hasText: /^10$/ })
            .click();
          assert.equal(
            await page
              .getByRole('button', { name: 'Apply Filters' })
              .isDisabled(),
            true,
          );
          await page.setViewportSize({ width: 390, height: 844 });
          await click('Clear All');
          assert.equal(await page.getByRole('alert').count(), 0);
          await click('Work type');
          await page
            .getByRole('option', { name: 'Booking', exact: true })
            .click();
          await click('Status');
          await page.getByRole('option', { name: 'Confirmed' }).click();
          assert.equal(requests.length, count + 1);
          await Promise.all([waitForList(), click('Apply Filters')]);
          await row.waitFor();
          assert.equal(params().get('kind'), 'booking');
          assert.equal(params().get('status'), 'Confirmed');
          assert.equal(params().has('view'), false);
          assert.equal(requests.length, count + 2);
          await drawer.waitFor({ state: 'hidden' });
          const trigger = page.locator('.list-tools [aria-haspopup="dialog"]');
          assert.match(await trigger.innerText(), /2/);
          await trigger.click();
          assert.match(
            await drawer.getByRole('button', { name: 'Status' }).innerText(),
            /Confirmed/,
          );
          await drawer.getByRole('button', { name: 'Clear All' }).click();
          await click('Close filters');
          await drawer.waitFor({ state: 'hidden' });
          assert.equal(params().get('status'), 'Confirmed');
          assert.equal(requests.length, count + 2);
          await Promise.all([waitForList(), click('Next')]);
          await row.waitFor();
          assert.equal(params().get('page'), '2');
          await row.click();
          await page
            .getByRole('link', { name: /Work Assignments/ })
            .filter({ hasText: '←' })
            .click();
          await row.waitFor();
          assert.equal(params().get('page'), '2');
          assert.equal(params().get('status'), 'Confirmed');
          await Promise.all([waitForList(), click('Completed')]);
          assert.equal(params().has('status'), false);
          assert.equal(params().has('page'), false);
          await page.getByRole('button', { name: /Remove Work type/ }).click();
          assert.equal(params().has('kind'), false);
          await click('Clear search');
          assert.equal(params().has('q'), false);
        } finally {
          page.off('request', observe);
        }
      },
    );
    await t.test(
      'assignment search ignores late responses and recovers after errors',
      async () => {
        const pattern = '**/workspace/assignments?*';
        let fail = true;
        await page.route(pattern, async (route) => {
          const q = new URL(route.request().url()).searchParams.get('q');
          if (q === 'slow')
            await new Promise((resolve) => setTimeout(resolve, 1100));
          if (q === 'failure' && fail) {
            fail = false;
            return route.fulfill({
              status: 422,
              json: { message: 'Could not load' },
            });
          }
          await route.fulfill({
            json: {
              items: [{ ...assignment, project: q || 'Initial project' }],
              total: 1,
              roles: [],
              projects: [],
            },
          });
        });
        try {
          await page.goto(origin + '/assignments?q=initial');
          const search = page.getByRole('searchbox', {
            name: 'Search assignments',
          });
          const row = page.locator('a.work-row').first();
          await row.waitFor();
          await Promise.all([
            page.waitForRequest('**/workspace/assignments?q=slow'),
            search.fill('slow'),
          ]);
          await search.fill('fast');
          await row.filter({ hasText: 'fast' }).waitFor();
          await page.waitForTimeout(1150);
          assert.match(await row.innerText(), /fast/);
          await search.fill('failure');
          await page.getByRole('button', { name: 'Retry' }).click();
          await row.filter({ hasText: 'failure' }).waitFor();
        } finally {
          await page.unroute(pattern);
        }
      },
    );
    await t.test('workspace routes fit supported viewports', async () => {
      const widths = [320, 360, 375, 390, 393, 414, 430, 480, 768, 820, 1024];
      await page.evaluate(() =>
        window.localStorage.setItem('studio-appearance', 'dark'),
      );
      const paths = [
        '/dashboard',
        '/media',
        '/enquiries',
        '/clients',
        '/clients/client',
        '/estimates',
        '/estimates/new',
        '/estimates/estimate',
        '/estimates/estimate/edit',
        '/bookings',
        '/bookings/booking',
        '/calendar',
        '/calendar/date-only',
        '/assignments',
        '/assignments/assignment',
        '/delivery',
        '/delivery/job',
        '/team-members',
        '/team-members/member',
        '/payments',
        '/team-payments',
        '/team-payments/salary-slip',
        '/expenses',
        '/profit-loss',
        '/team',
        '/activity-log',
        '/settings',
        '/missing',
        ...records.data.documents.map((doc) => '/documents/' + doc.id),
      ];
      const overflow = [];
      const pageErrors = [];
      const onError = (error) =>
        pageErrors.push(page.url() + ' ' + error.message);
      page.on('pageerror', onError);
      try {
        for (const path of paths) {
          await page.goto(origin + path);
          await page.locator('#studio-main').waitFor();
          await page.locator('.studio-loading').waitFor({ state: 'detached' });
          await page.evaluate(() => document.fonts.ready.then(() => true));
          for (const [width, height] of [
            ...widths.map((width) => [width, 844]),
            [667, 375],
            [1440, 900],
          ]) {
            await page.setViewportSize({ width, height });
            const excess = await page.evaluate(
              () =>
                document.documentElement.scrollWidth -
                document.documentElement.clientWidth,
            );
            if (excess > 1) {
              const elements = await page
                .locator('#studio-main')
                .evaluate((root) =>
                  [...root.querySelectorAll('*')]
                    .filter((el) => {
                      const bounds = el.getBoundingClientRect();
                      return (
                        bounds.width &&
                        bounds.right > window.innerWidth + 1 &&
                        !el.closest('.overflow-x-auto')
                      );
                    })
                    .slice(0, 5)
                    .map((el) => el.getAttribute('class')),
                );
              overflow.push({ path, width, excess, elements });
            }
            if (
              [320, 820].includes(width) &&
              [
                '/dashboard',
                '/estimates/new',
                '/documents/short-quotation',
                '/team-payments/salary-slip',
              ].includes(path)
            ) {
              await capture(path.slice(1).replaceAll('/', '-') + '-' + width);
            }
          }
        }
      } finally {
        page.off('pageerror', onError);
      }
      assert.deepEqual(
        pageErrors,
        [],
        'Invalid route fixture or route rendering error',
      );
      assert.deepEqual(overflow, [], 'Studio route page overflow');
      await page.setViewportSize({ width: 320, height: 550 });
      await page.goto(origin + '/dashboard');
      await button('Menu').click();
      await capture('drawer-320');
      const drawer = page.getByRole('dialog', { name: 'Studio menu' });
      await drawer.waitFor();
      assert.equal(
        await page.evaluate(
          () => getComputedStyle(document.documentElement).overflowY,
        ),
        'hidden',
      );
      assert.ok(
        await drawer
          .getByRole('button', { name: 'Close menu' })
          .evaluate((element) => element === document.activeElement),
      );
      await drawer.getByRole('link', { name: 'Settings' }).click();
      await page.waitForURL('**/settings');
      await drawer.waitFor({ state: 'hidden' });
      await button('Menu').click();
      await page.keyboard.press('Escape');
      await drawer.waitFor({ state: 'hidden' });

      for (const path of [
        '/documents/short-quotation',
        '/team-payments/salary-slip',
      ]) {
        await page.goto(origin + path);
        const preview = page.getByRole('region', { name: 'Document preview' });
        const fit = () =>
          preview.evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
        await preview.waitFor();
        await page.waitForFunction(() => {
          const preview = document.querySelector(
            '[aria-label="Document preview"]',
          );
          return preview.scrollWidth <= preview.clientWidth + 1;
        });
        await button('Zoom in').click();
        assert.equal(await fit(), false);
        await button('Fit width').click();
        assert.equal(await fit(), true);
        await page.setViewportSize({ width: 667, height: 375 });
        assert.equal(
          await button('Fit width').getAttribute('aria-pressed'),
          'true',
        );
        assert.equal(await fit(), true);
        await page.setViewportSize({ width: 320, height: 550 });
      }
    });
    await t.test(
      'mobile navigation preserves restricted workspace roles',
      async () => {
        await page.setViewportSize({ width: 390, height: 844 });
        try {
          for (const [nextRole, destination, label] of [
            ['editor', '/delivery', 'Editing & Delivery'],
            ['portfolio-editor', '/media', 'Website photos'],
          ]) {
            role = nextRole;
            await page.goto(origin + '/team');
            await page.waitForURL(origin + destination);
            // The redirect commits before the lazy destination mounts and closes the old drawer.
            await page.locator('#studio-main h1').first().waitFor();
            await button('Menu').click();
            const drawer = page.getByRole('dialog', { name: 'Studio menu' });
            const navigation = drawer.getByRole('navigation');
            await navigation
              .getByRole('link', { name: label, exact: true })
              .waitFor();
            assert.deepEqual(
              await navigation.getByRole('link').allTextContents(),
              [label, 'Settings'],
            );
            await navigation.getByRole('link', { name: 'Settings' }).click();
            await drawer.waitFor({ state: 'hidden' });
            await page.getByRole('link', { name: 'Application' }).waitFor();
            assert.equal(await page.locator('#settings').count(), 0);
            assert.equal(
              await page.getByRole('link', { name: 'Studio Details' }).count(),
              0,
            );
            await page.goto(origin + '/settings/details');
            await page.waitForURL('**/settings');
            assert.equal(await page.locator('#settings').count(), 0);
          }
        } finally {
          role = 'owner';
        }
      },
    );
    await t.test(
      'all document layouts share the preview and paginated print watermark',
      async () => {
        await page.setViewportSize({ width: 1440, height: 1100 });
        for (const [doc, expectedPages] of [
          [quotation, 1],
          [singleEventQuotation, 1],
          [longQuotation, 9],
          ...otherDocuments.map((doc) => [doc, 1]),
          [salarySlip, 1],
        ]) {
          const route = doc === salarySlip ? '/team-payments/' : '/documents/';
          await page.goto(origin + route + doc.id);
          const paper = page.locator('.document-paper');
          if (doc === quotation) {
            const text = await paper.innerText();
            assert.match(text, /Package/);
            assert.match(text, /Total Payable/);
            assert.match(text, /Valid until 15 Feb 2027/);
            assert.match(text, /Candid Photographer/);
            assert.match(text, /Crew Requirements\s*6 members/);
            assert.match(text, /× 2/);
            assert.match(text, /TBC/);
            assert.match(text, /Jenil Gajera/);
            assert.doesNotMatch(
              text,
              /Function|Date & Time|Photography Assistant/,
            );
            assert.doesNotMatch(text, /\nVersion 1\n/);
            assert.doesNotMatch(text, /Extras|Discount/);
            assert.doesNotMatch(text, /minutes|seconds/);
          }
          if (doc === singleEventQuotation) {
            const text = await paper.innerText();
            assert.match(text, /Crew Requirements\s*6 members/);
            assert.match(text, /Highlight Film · 3 minutes/);
            assert.match(text, /Photo Album · 12×18 inches · 40 pages/);
            assert.match(text, /On-site photo selection/);
            assert.doesNotMatch(text, /Photography Assistant/);
          }
          if (doc.id === 'booking-order')
            assert.match(await paper.innerText(), /Crew required · 6/);
          if (doc.id === 'final-payment-receipt')
            assert.match(await paper.innerText(), /Final Payment Receipt/i);
          const watermark = paper.locator('.document-watermark');
          await watermark.waitFor({ state: 'attached' });
          assert.equal(await watermark.count(), 1);
          await watermark.evaluate((img) => img.decode());
          const geometry = await watermark.evaluate((img) => {
            const frame = img.parentElement.getBoundingClientRect();
            const bounds = img.getBoundingClientRect();
            return {
              ratio: bounds.width / frame.width,
              centerX: bounds.x + bounds.width / 2 - frame.x,
              centerY: bounds.y + bounds.height / 2 - frame.y,
              width: frame.width,
              opacity: getComputedStyle(img).opacity,
            };
          });
          assert.ok(Math.abs(geometry.ratio - 0.55) < 0.001);
          assert.ok(Math.abs(geometry.centerX - geometry.width / 2) < 1);
          assert.ok(Math.abs(geometry.centerY - 561.5) < 1);
          assert.equal(geometry.opacity, '0.1');

          const preview = await paper.screenshot(
            output && { path: join(output, doc.id + '-preview.png') },
          );
          const hidden = await page.addStyleTag({
            content:
              '@media screen { .document-watermark { visibility: hidden } }',
          });
          const unmarkedPreview = await paper.screenshot();
          assert.notDeepEqual(preview, unmarkedPreview);
          await hidden.evaluate((node) => node.remove());

          await page.emulateMedia({ media: 'print' });
          assert.equal(
            await watermark.evaluate((img) => getComputedStyle(img).opacity),
            '0.06',
          );
          await page.evaluate(() => document.fonts.ready);
          const pdf = await page.pdf({
            preferCSSPageSize: true,
            printBackground: false,
            ...(output && { path: join(output, doc.id + '.pdf') }),
          });
          const pages = (bytes) =>
            [...bytes.toString('latin1').matchAll(/\/Type \/Page\b/g)].length;
          assert.equal(pages(pdf), expectedPages, doc.id);
          assert.match(pdf.toString('latin1'), /\/Subtype \/Image\b/);
          const style = await page.addStyleTag({
            content: '.document-watermark { display: none }',
          });
          const baseline = await page.pdf({
            preferCSSPageSize: true,
            ...(output && { path: join(output, doc.id + '-baseline.pdf') }),
          });
          assert.equal(pages(baseline), expectedPages);
          await style.evaluate((node) => node.remove());
          await page.emulateMedia({ media: 'screen' });
        }
      },
    );
  },
);
