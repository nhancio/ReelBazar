import assert from 'node:assert/strict';
import test from 'node:test';
import { parseWhatsAppMessages } from './webhook';

test('parses text messages and ignores statuses and non-text', () => {
  const payload = {
    entry: [
      {
        changes: [
          {
            value: {
              messages: [
                { from: '9199', type: 'text', text: { body: 'hi' } },
                { from: '9188', type: 'image', image: { id: 'x' } },
              ],
              statuses: [{ id: 'wamid.x', status: 'delivered' }],
            },
          },
        ],
      },
    ],
  };
  assert.deepEqual(parseWhatsAppMessages(payload), [{ from: '9199', text: 'hi' }]);
  assert.deepEqual(parseWhatsAppMessages({}), []);
  assert.deepEqual(parseWhatsAppMessages(null), []);
});
