import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeRole } from './middleware/auth';

test('normalizeRole maps legacy persona', () => {
  assert.equal(normalizeRole({ role: 'brand' }), 'brand');
  assert.equal(normalizeRole({ role: 'influencer' }), 'influencer');
  assert.equal(normalizeRole({ persona: 'Brand' }), 'brand');
  assert.equal(normalizeRole({ persona: 'Creator' }), 'influencer');
  assert.equal(normalizeRole({}), 'influencer');
  assert.equal(normalizeRole(undefined), 'influencer');
});
