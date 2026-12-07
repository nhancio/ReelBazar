import assert from 'node:assert/strict';
import test from 'node:test';
import { computeBalance } from './services/ledger';

test('balance sums by state and reserves pending payouts', () => {
  const b = computeBalance([
    { type: 'earning', amountInr: 1000, state: 'available' },
    { type: 'earning', amountInr: 500, state: 'pending' },
    { type: 'payout', amountInr: -400, state: 'paid' },
    { type: 'payout', amountInr: -200, state: 'pending' },
  ]);
  assert.equal(b.available, 800);
  assert.equal(b.pending, 500);
  assert.equal(b.paid, 400);
});

test('balance never goes negative', () => {
  const b = computeBalance([{ type: 'payout', amountInr: -900, state: 'pending' }]);
  assert.equal(b.available, 0);
});
