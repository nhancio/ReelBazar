import assert from 'node:assert/strict';
import test from 'node:test';
import { validateComplianceInput } from './services/compliance';

test('compliance validation enforces kind, title, and ISO expiry', () => {
  assert.equal(validateComplianceInput({}).ok, false);
  const bad = validateComplianceInput({ kind: 'nope', title: '' });
  assert.equal(bad.ok, false);

  const good = validateComplianceInput({ kind: 'tax_id', title: 'GST certificate', expiresAt: '2027-01-01T00:00:00.000Z' });
  assert.equal(good.ok, true);
  if (good.ok) assert.equal(good.value.kind, 'tax_id');

  assert.equal(validateComplianceInput({ kind: 'contract', title: 'x', expiresAt: 'not-a-date' }).ok, false);
});
