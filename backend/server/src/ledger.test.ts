import assert from 'node:assert/strict';
import test from 'node:test';
import { computeBalance, validatePayoutInput } from './services/ledger';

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

test('validatePayoutInput checks integer minimum, method and UPI id', () => {
  assert.equal(validatePayoutInput({ amountInr: 99 }).ok, false);
  assert.equal(validatePayoutInput({ amountInr: 100.5 }).ok, false);
  assert.equal(validatePayoutInput({ amountInr: 500, method: 'crypto' }).ok, false);
  assert.equal(validatePayoutInput({ amountInr: 500, method: 'upi', upiId: '' }).ok, false);
  assert.equal(validatePayoutInput({ amountInr: 500, method: 'upi', upiId: 'bad-upi' }).ok, false);
  const okUpi = validatePayoutInput({ amountInr: 500, method: 'upi', upiId: 'creator@okaxis' });
  assert.equal(okUpi.ok, true);
  if (okUpi.ok) assert.deepEqual(okUpi.value, { amountInr: 500, method: 'upi', upiId: 'creator@okaxis' });
  const okBank = validatePayoutInput({ amountInr: 500, method: 'bank' });
  assert.equal(okBank.ok, true);
  if (okBank.ok) assert.deepEqual(okBank.value, { amountInr: 500, method: 'bank', upiId: null });
});
