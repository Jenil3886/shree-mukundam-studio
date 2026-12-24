import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  activateSession,
  clearPrivateSession,
  hasTabDrafts,
  privateStorage,
  paymentReplayKey,
} from '../src/data/privateSession.ts';

function storage() {
  return Object.create({
    getItem(key) {
      return this[key] ?? null;
    },
    setItem(key, value) {
      this[key] = value;
    },
    removeItem(key) {
      delete this[key];
    },
  });
}
const user = {
  email: 'one@example.test',
  draftOwner: 'one',
  role: 'manager',
  expiresAt: '2030-01-01',
  permissions: ['finance.read', 'clients.read'],
};
const key = JSON.stringify([
  'studio-estimate-builder',
  'one',
  '/estimates/new',
  null,
]);

test('private storage follows verified account, expiry, assignment and grants', () => {
  const tab = storage(),
    disk = storage();
  Object.defineProperty(globalThis, 'sessionStorage', {
    value: tab,
    configurable: true,
  });
  Object.defineProperty(globalThis, 'localStorage', {
    value: disk,
    configurable: true,
  });
  disk.setItem('studio-appearance', 'dark');
  disk.setItem(key, 'draft');
  disk.setItem(key.replace('one', 'two'), 'foreign');
  activateSession(user);
  assert.equal(privateStorage().getItem(key), 'draft');
  assert(!JSON.stringify(disk).includes('draft'));
  assert(!JSON.stringify(tab).includes('foreign'));
  activateSession({ ...user, permissions: [...user.permissions].reverse() });
  assert(hasTabDrafts());
  for (const changes of [
    { draftOwner: 'other' },
    { role: 'editor' },
    { permissions: [] },
    { memberId: 'new' },
    { expiresAt: '2031-01-01' },
  ]) {
    activateSession(user);
    privateStorage().setItem(key, 'draft');
    privateStorage().setItem('studio-package-filters', 'private');
    activateSession({ ...user, ...changes });
    assert(!hasTabDrafts());
    assert.equal(tab.getItem('studio-package-filters'), null);
  }
  privateStorage().setItem(key, 'draft');
  clearPrivateSession();
  assert.throws(privateStorage);
  assert.deepEqual(Object.keys(tab), []);
  assert.equal(disk.getItem('studio-appearance'), 'dark');
});
test('payment replay preserves request ID without persisting an email', async () => {
  const tab = storage();
  Object.defineProperty(globalThis, 'sessionStorage', {
    value: tab,
    configurable: true,
  });
  const old = 'studio-payment-one@example.test:hash';
  tab.setItem(old, 'receipt');
  const next = await paymentReplayKey(old);
  assert.equal(tab.getItem(next), 'receipt');
  assert(!JSON.stringify(tab).includes('@'));
  assert.notEqual(await paymentReplayKey(old.replace('one', 'two')), next);
});
