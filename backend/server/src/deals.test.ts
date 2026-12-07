import assert from 'node:assert/strict';
import test from 'node:test';
import { canTransition } from './services/deals';

test('deal stage transitions respect actor', () => {
  assert.equal(canTransition('invited', 'negotiating', 'influencer'), true);
  assert.equal(canTransition('invited', 'accepted', 'brand'), false);
  assert.equal(canTransition('accepted', 'in_progress', 'influencer'), true);
  assert.equal(canTransition('submitted', 'approved', 'brand'), true);
  assert.equal(canTransition('submitted', 'in_progress', 'brand'), true);
  assert.equal(canTransition('submitted', 'in_progress', 'influencer'), false);
  assert.equal(canTransition('approved', 'paid', 'brand'), true);
  assert.equal(canTransition('paid', 'negotiating', 'brand'), false);
  assert.equal(canTransition('in_progress', 'submitted', 'brand'), false);
});
