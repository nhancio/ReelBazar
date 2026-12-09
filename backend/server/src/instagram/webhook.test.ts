import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  applyIntroResponse,
  buildCommentAutoReply,
  parseInstagramEvents,
  verifyMetaSignature,
} from './webhook';

test('verifyMetaSignature accepts valid HMAC-SHA256 and rejects tampered payloads', () => {
  const secret = 'test-secret-123';
  const body = JSON.stringify({ object: 'instagram', entry: [] });
  const sig = 'sha256=' + crypto.createHmac('sha256', secret).update(body).digest('hex');

  assert.equal(verifyMetaSignature(body, sig, secret), true);
  assert.equal(verifyMetaSignature(body + 'x', sig, secret), false);
  assert.equal(verifyMetaSignature(body, 'sha256=deadbeef', secret), false);
});

test('parseInstagramEvents parses DMs, ignores echo messages, and parses comments + mentions', () => {
  const events = parseInstagramEvents({
    object: 'instagram',
    entry: [
      {
        messaging: [
          {
            sender: { id: 'ig_user_1' },
            recipient: { id: 'rava_ig_bot' },
            message: { mid: 'm1', text: 'Hey Rava, find me skincare brand deals' },
          },
          {
            sender: { id: 'rava_ig_bot' },
            recipient: { id: 'ig_user_1' },
            message: { mid: 'm2', text: 'Echo should be ignored', is_echo: true },
          },
        ],
        changes: [
          {
            field: 'comments',
            value: {
              id: 'c_101',
              media: { id: 'med_1' },
              from: { id: 'u_2', username: 'ananya.styles' },
              text: 'WORTH',
            },
          },
          {
            field: 'mentions',
            value: {
              comment_id: 'c_202',
              media_id: 'med_2',
              from: { id: 'u_3', username: 'auraplusplus' },
              text: '@rava.one find us 100 creators for our brand campaign',
            },
          },
        ],
      },
    ],
  });

  assert.equal(events.length, 3);
  assert.equal(events[0].kind, 'dm');
  assert.equal(events[1].kind, 'comment');
  assert.equal(events[2].kind, 'mention');

  if (events[1].kind === 'comment') {
    const reply = buildCommentAutoReply(events[1]);
    assert.ok(reply.privateDm.includes('rava.one/myvalue?handle=ananya.styles'));
  }
});

test('double-opt-in intro only connects when both brand and creator accept', () => {
  const s1 = applyIntroResponse({ brandOptIn: true, creatorOptIn: false, status: 'pending' }, 'creator', true);
  assert.equal(s1.status, 'connected');
  assert.equal(s1.brandOptIn, true);
  assert.equal(s1.creatorOptIn, true);

  const s2 = applyIntroResponse({ brandOptIn: true, creatorOptIn: false, status: 'pending' }, 'creator', false);
  assert.equal(s2.status, 'declined');
});
