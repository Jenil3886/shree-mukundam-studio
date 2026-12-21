import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  crewRoles,
  crewTotal,
  customError,
  missingCoverage,
  staffing,
  crewTextRows,
} from '../src/data/crew.ts';

test('coverage warnings use the corresponding lead roles without changing quantities', () => {
  const coverage = ['Photography', 'Video', 'Drone'];
  const rows = Object.entries(crewRoles).map(([code, label]) => ({
    code,
    label,
    quantity: 1,
  }));
  assert.deepEqual(missingCoverage(coverage, rows), []);
  assert.deepEqual(missingCoverage(coverage, [rows[5]]), coverage);
  assert.deepEqual(missingCoverage(coverage, [rows[0], rows[2]]), ['Drone']);
  assert.deepEqual(missingCoverage(coverage, [rows[1], rows[3], rows[4]]), []);
  assert.equal(crewTotal([{}, { crewRequirements: rows }]), 6);
  assert.deepEqual(crewTextRows([rows[0]]), ['Candid Photographer × 1']);
});
test('custom names are single-line, normalized and unique within each event', () => {
  const custom = { code: 'custom', label: 'Lighting Assistant', quantity: 2 };
  assert.equal(customError([custom], custom), '');
  for (const label of [
    '  ',
    'DRONE operator',
    ' lighting   assistant  ',
    'x'.repeat(65),
    'a\nb',
  ]) {
    const next = { ...custom, label };
    assert.ok(customError([custom, next], next));
  }
});
test('staffing counts only current estimate positions and preserves gaps on cancellation', () => {
  const event = {
    id: 'a',
    crewRequirements: [{ code: 'candidPhotographer', quantity: 2 }],
  };
  const slot = {
    scope: { kind: 'booking', eventId: 'a' },
    crewSource: {},
    status: 'Vacant',
  };
  const assigned = { ...slot, memberId: 'member', status: 'Planned' };
  const state = staffing(
    [event, { id: 'b' }],
    [
      slot,
      assigned,
      { ...assigned, status: 'Replaced' },
      { ...assigned, crewSource: undefined },
    ],
  );
  assert.deepEqual([state.required, state.assigned, state.vacant], [2, 1, 1]);
  assert.equal(state.rows[1].required, 0);
  const cancelled = staffing(
    [event],
    [assigned, { ...slot, status: 'Cancelled' }],
  );
  assert.deepEqual(
    [cancelled.required, cancelled.assigned, cancelled.vacant],
    [2, 1, 0],
  );
});
