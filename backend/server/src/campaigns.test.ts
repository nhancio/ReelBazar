import assert from 'node:assert/strict';
import test from 'node:test';
import { matchesInfluencer, validateCampaignInput } from './services/campaigns';

test('campaign validation rejects empty and negative budgets', () => {
  assert.equal(validateCampaignInput({}).ok, false);
  assert.equal(validateCampaignInput({ title: 'x', brief: 'y', budgetInr: -1, type: 'activation' }).ok, false);
  assert.equal(validateCampaignInput({ title: 'x', brief: 'y', budgetInr: 100, type: 'nope' }).ok, false);
});

test('campaign validation accepts a complete input and normalizes arrays', () => {
  const r = validateCampaignInput({
    title: '  Launch  ',
    brief: 'Post 2 reels',
    budgetInr: 50000,
    type: 'activation',
    deliverables: ['2 reels'],
    niches: ['fashion'],
    platforms: ['instagram'],
  });
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.value.title, 'Launch');
    assert.deepEqual(r.value.deliverables, ['2 reels']);
  }
});

test('fit score rewards niche and platform overlap', () => {
  const c = { niches: ['fashion'], platforms: ['instagram'] } as never;
  const good = matchesInfluencer(c, { niches: ['fashion'], platforms: ['instagram'] });
  const bad = matchesInfluencer(c, { niches: ['tech'], platforms: ['linkedin'] });
  assert.ok(good > bad);
  assert.ok(good <= 100 && bad >= 0);
});
