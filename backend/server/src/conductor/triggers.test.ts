import assert from 'node:assert/strict';
import test from 'node:test';
import { planTriggers, resolveAdvisoryAction } from './triggers';

const now = new Date('2026-12-07T00:00:00.000Z');

const base = {
  deals: [] as never[],
  campaigns: [] as never[],
  creators: [] as never[],
  compliance: [] as never[],
};

test('deadline within 48h produces a reminder; far deadline does not', () => {
  const soon = planTriggers({
    ...base,
    now,
    deals: [
      { id: 'd1', influencerUid: 'u1', brandId: 'b1', stage: 'accepted', deadline: '2026-12-08T00:00:00.000Z' },
      { id: 'd2', influencerUid: 'u1', brandId: 'b1', stage: 'accepted', deadline: '2026-12-20T00:00:00.000Z' },
      { id: 'd3', influencerUid: 'u1', brandId: 'b1', stage: 'paid', deadline: '2026-12-08T00:00:00.000Z' },
    ],
  });
  assert.equal(soon.length, 1);
  assert.equal(soon[0].kind, 'deadline_reminder');
  assert.equal(soon[0].uid, 'u1');
});

test('live campaign matching creator produces campaign_match; invited creator does not', () => {
  const plans = planTriggers({
    ...base,
    now,
    campaigns: [
      { id: 'c1', brandId: 'b1', title: 'Launch', status: 'live', niches: ['fashion'], platforms: ['instagram'], invitedUids: [] },
      { id: 'c2', brandId: 'b1', title: 'Other', status: 'live', niches: ['fashion'], platforms: ['instagram'], invitedUids: ['u1'] },
    ],
    creators: [{ uid: 'u1', niches: ['fashion'], platforms: ['instagram'] }],
  });
  assert.deepEqual(plans.map((p) => p.kind), ['campaign_match']);
  assert.equal(plans[0].payload.campaignId, 'c1');
});

test('expiring compliance doc produces a plan and keys are deterministic', () => {
  const input = {
    ...base,
    now,
    compliance: [{ id: 'doc1', uid: 'u1', title: 'GST', status: 'submitted', expiresAt: '2026-12-20T00:00:00.000Z' }],
  };
  const a = planTriggers(input);
  const b = planTriggers(input);
  assert.equal(a.length, 1);
  assert.equal(a[0].kind, 'compliance_expiry');
  assert.deepEqual(a.map((p) => p.idempotencyKey), b.map((p) => p.idempotencyKey));
});

test('resolveAdvisoryAction handles proactive kinds and ignores executable tools', () => {
  assert.equal(resolveAdvisoryAction({ kind: 'deadline_reminder', payload: { dealId: 'd1' } })?.acknowledged, true);
  assert.equal(resolveAdvisoryAction({ kind: 'campaign_match', payload: { campaignId: 'c1' } })?.acknowledged, true);
  assert.equal(resolveAdvisoryAction({ kind: 'compliance_expiry', payload: { docId: 'doc1' } })?.acknowledged, true);
  assert.equal(resolveAdvisoryAction({ kind: 'send_email', payload: {} }), null);
});
