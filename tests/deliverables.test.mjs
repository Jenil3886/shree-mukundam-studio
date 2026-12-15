import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  deliverableSummaries,
  initialDeliverables,
  newDeliverable,
  normalizeDeliverableQuantities,
} from '../src/data/deliverables.ts';

test('deliverable summaries keep ranges, optional details, units and custom wording', () => {
  assert.deepEqual(
    deliverableSummaries([
      {
        id: 'film',
        kind: 'Highlight Film',
        quantity: '1',
        duration: '3–5 minutes',
      },
      { id: 'reels', kind: 'Reels', quantity: '4', duration: '30–60 seconds' },
      { id: 'photos', kind: 'Edited Photos', photoCount: '300–400' },
      {
        id: 'album',
        kind: 'Photo Album',
        quantity: '1',
        size: '12×18 inches',
        pages: '40',
      },
      { id: 'video', kind: 'Full Video' },
      { id: 'custom', kind: 'Custom', name: 'Legacy Gujarati gallery · જેનિલ' },
    ]),
    [
      '1 Highlight Film · 3–5 minutes',
      '4 Reels · 30–60 seconds each',
      '300–400 Edited Photos',
      '1 Photo Album · 12×18 inches · 40 pages',
      '1 Full Video',
      'Legacy Gujarati gallery · જેનિલ',
    ],
  );
});

test('legacy entries retain exact wording and package selections get independent editable IDs', () => {
  const legacy = ['Album - legacy description', 'ફોટા gallery'];
  assert.deepEqual(
    deliverableSummaries(initialDeliverables({ deliverables: legacy })),
    legacy,
  );
  const pack = [
    {
      id: 'package-reels',
      kind: 'Reels',
      quantity: '4',
      duration: '30–60 seconds',
    },
  ];
  const items = initialDeliverables(undefined, pack, () => 'estimate-reels');
  assert.equal(items[0].id, 'estimate-reels');
  items[0].quantity = '6';
  assert.equal(pack[0].quantity, '4');
  const reopened = initialDeliverables({
    deliverables: deliverableSummaries(items),
    deliverableSelections: items,
  });
  assert.deepEqual(reopened, items);
  assert.notEqual(reopened, items);
  assert.deepEqual(
    deliverableSummaries(items.filter((item) => item.kind !== 'Reels')),
    [],
  );
});

test('new selections use existing duration guidance without inventing missing defaults', () => {
  assert.deepEqual(newDeliverable('Highlight Film', 'film'), {
    id: 'film',
    kind: 'Highlight Film',
    quantity: '1',
    duration: '3 minutes',
  });
  assert.equal(newDeliverable('Reels', 'reels').duration, '30 seconds');
  for (const kind of ['Full Video', 'Short Video', 'Photo Album']) {
    const item = newDeliverable(kind, 'item');
    assert.equal(item.quantity, '1');
    assert.equal(item.duration, undefined);
    assert.equal(item.size, undefined);
  }
  assert.deepEqual(newDeliverable('Edited Photos', 'photos'), {
    id: 'photos',
    kind: 'Edited Photos',
  });
  const prior = [
    { id: 'a', kind: 'Highlight Film', quantity: '2', duration: '7 minutes' },
  ];
  assert.deepEqual(normalizeDeliverableQuantities(prior), prior);
  assert.equal(
    normalizeDeliverableQuantities([
      { id: 'b', kind: 'Reels', quantity: '' },
    ])[0].quantity,
    '1',
  );
});
