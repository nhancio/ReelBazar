import assert from 'node:assert/strict';
import test from 'node:test';
import { getConnector, simulateStats } from './connectors';

test('getConnector resolves platforms and rejects unknown', () => {
  assert.equal(getConnector('instagram').platform, 'instagram');
  assert.equal(getConnector('x').platform, 'x');
  assert.equal(getConnector('linkedin').platform, 'linkedin');
  assert.throws(() => getConnector('myspace'));
});

test('simulator is deterministic and bounded', () => {
  const a = simulateStats('x', 'rava');
  const b = simulateStats('x', 'rava');
  assert.deepEqual(a, b);
  assert.ok(a.followers >= 1000 && a.followers <= 91000);
  assert.ok(a.engagementRate > 0);
  assert.notDeepEqual(simulateStats('x', 'other'), a);
});
