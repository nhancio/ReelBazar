import assert from 'node:assert/strict';
import test from 'node:test';
import { decryptSecret, encryptSecret } from './utils/secrets';

test('roundtrip encrypts and decrypts', () => {
  const enc = encryptSecret('ig-access-token-123');
  assert.notEqual(enc, 'ig-access-token-123');
  assert.equal(decryptSecret(enc), 'ig-access-token-123');
});

test('tampered ciphertext fails closed', () => {
  const enc = encryptSecret('secret');
  const parts = enc.split('.');
  parts[2] = parts[2].slice(0, -2) + 'AA';
  assert.throws(() => decryptSecret(parts.join('.')));
});
