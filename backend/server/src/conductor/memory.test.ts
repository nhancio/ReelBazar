import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeFact } from './memory';

const now = '2026-12-07T00:00:00.000Z';

test('first fact gets default confidence', () => {
  const f = mergeFact(null, { key: 'Niche', value: 'fashion', source: 'chat' }, now);
  assert.equal(f.key, 'niche');
  assert.equal(f.value, 'fashion');
  assert.ok(f.confidence > 0 && f.confidence <= 1);
});

test('same value keeps confidence and refreshes timestamp', () => {
  const first = mergeFact(null, { key: 'niche', value: 'fashion', source: 'chat' }, now);
  const second = mergeFact(first, { key: 'niche', value: 'fashion', source: 'chat' }, '2026-12-08T00:00:00.000Z');
  assert.ok(second.confidence >= first.confidence);
  assert.equal(second.updatedAt, '2026-12-08T00:00:00.000Z');
});

test('different value overwrites and confidence is capped at 1', () => {
  const first = mergeFact(null, { key: 'niche', value: 'fashion', source: 'chat', confidence: 0.95 }, now);
  const second = mergeFact(first, { key: 'niche', value: 'beauty', source: 'inferred', confidence: 0.95 }, now);
  assert.equal(second.value, 'beauty');
  assert.equal(second.source, 'inferred');
  assert.ok(second.confidence <= 1);
});
