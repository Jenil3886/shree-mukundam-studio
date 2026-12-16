import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pageSlices } from '../src/data/documentPages.ts';
import {
  clientFacingAmount,
  clientFacingRows,
} from '../src/data/documentRows.ts';

test('client documents omit zero extras and discounts but keep positive adjustments', () => {
  assert.deepEqual(
    clientFacingRows([
      { label: 'Package', value: 35000 },
      { label: 'Extras', value: 0 },
      { label: 'Discount', value: null },
      { label: 'Discount', value: 2500 },
      { label: 'Discount', value: -500 },
      { label: 'Travel', value: 0 },
    ]),
    [
      { label: 'Package', value: 35000 },
      { label: 'Discount', value: 2500 },
      { label: 'Discount', value: -500 },
      { label: 'Travel', value: 0 },
    ],
  );
  assert.equal(clientFacingAmount('Discount', -500), 500);
});

test('A4 pagination keeps straddling rows and heading groups together', () => {
  const pages = pageSlices(350, 120, [
    { start: 260, end: 310 },
    { start: 205, end: 250 },
    { start: 100, end: 135 },
  ]);
  assert.deepEqual(pages, [
    { top: 0, height: 100 },
    { top: 100, height: 105 },
    { top: 205, height: 120 },
    { top: 325, height: 25 },
  ]);
});
test('oversized content cannot cause an empty or endless page', () => {
  assert.deepEqual(pageSlices(250, 100, [{ start: 0, end: 140 }]), [
    { top: 0, height: 100 },
    { top: 100, height: 100 },
    { top: 200, height: 50 },
  ]);
});
