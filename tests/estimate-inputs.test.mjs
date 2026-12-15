import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  draftAmount,
  normalizeNumericDraft,
  numericDraftError,
} from '../src/data/numericInput.ts';
import {
  eventTimingError,
  formatClockTime,
  toApiTime,
} from '../src/data/timeInput.ts';

test('numeric editing keeps empty, zero and decimal drafts distinct', () => {
  assert.equal(normalizeNumericDraft('025000'), '25000');
  assert.equal(normalizeNumericDraft('0004.50'), '4.50');
  assert.equal(normalizeNumericDraft('000'), '0');
  assert.equal(normalizeNumericDraft(''), '');
  assert.equal(draftAmount(''), 0);
  assert.equal(draftAmount('25000.25'), 25000.25);
  assert.equal(numericDraftError('0', { decimals: 2 }), '');
  assert.equal(numericDraftError('0', { min: 1 }), 'Enter 1 or more.');
  for (const value of ['-1', '0.5', '1e2'])
    assert.ok(numericDraftError(value, { min: 1 }));
  assert.ok(numericDraftError('1.001', { decimals: 2 }));
  assert.ok(numericDraftError('50.01', { decimals: 2, max: 50 }));
});

test('12-hour times round trip and validate date-aware event ranges', () => {
  assert.equal(toApiTime(9, 0, 'AM'), '09:00');
  assert.equal(toApiTime(6, 30, 'PM'), '18:30');
  assert.equal(toApiTime(12, 0, 'AM'), '00:00');
  assert.equal(toApiTime(12, 0, 'PM'), '12:00');
  assert.equal(toApiTime(13, 0, 'AM'), '');
  assert.equal(toApiTime(1, 60, 'AM'), '');
  assert.equal(formatClockTime('09:00'), '09:00 AM');
  assert.equal(formatClockTime('18:30'), '06:30 PM');
  assert.equal(formatClockTime('00:00'), '12:00 AM');
  assert.equal(formatClockTime('12:00'), '12:00 PM');
  assert.equal(formatClockTime('25:00'), '');
  const daytime = { date: '2026-12-15', start: '09:00', end: '18:30' };
  assert.equal(eventTimingError(daytime), undefined);
  const overnight = { date: daytime.date, start: '23:00', end: '01:00' };
  assert.equal(eventTimingError(overnight), 'end');
  assert.equal(
    eventTimingError({ ...overnight, endDate: '2026-12-16' }),
    undefined,
  );
  assert.equal(
    eventTimingError({ ...overnight, endDate: '2026-12-19' }),
    undefined,
  );
  assert.equal(
    eventTimingError({ ...overnight, endDate: '2026-12-14' }),
    'end-date',
  );
  assert.equal(eventTimingError({ ...daytime, end: daytime.start }), 'end');
  assert.equal(eventTimingError({ ...daytime, end: '' }), undefined);
});
