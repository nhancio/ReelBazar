import assert from 'node:assert/strict';
import test from 'node:test';
import { parseLinkedInMessages } from './webhook';

test('parses LinkedIn events and elements into messages', () => {
  const payload = {
    events: [{ from: 'member-1', message: { text: 'hello' } }],
    elements: [{ actor: 'member-2', text: 'hi there' }, { from: 'member-3', message: 'plain' }],
  };
  assert.deepEqual(parseLinkedInMessages(payload), [
    { from: 'member-1', text: 'hello' },
    { from: 'member-2', text: 'hi there' },
    { from: 'member-3', text: 'plain' },
  ]);
  assert.deepEqual(parseLinkedInMessages({}), []);
  assert.deepEqual(parseLinkedInMessages(null), []);
});
