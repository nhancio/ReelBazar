import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCommissionSplit, PLATFORM_COMMISSION_RATE } from './services/deals';
import { isCreatorEligibleForCampaign, validateCampaignInput } from './services/campaigns';
import { MCP_TOOLS } from './routes/mcp';

test('10% platform commission split computes creator net and platform fee accurately', () => {
  assert.equal(PLATFORM_COMMISSION_RATE, 0.1);
  const split = computeCommissionSplit(1000);
  assert.deepEqual(split, {
    grossAmountInr: 1000,
    platformFeeInr: 100,
    creatorNetInr: 900,
    commissionRate: 0.1,
  });
});

test('programmatic campaign input auto-computes budget from targetCreators * maxRatePerReelInr', () => {
  const res = validateCampaignInput({
    title: 'Aura Plus Plus Reel Drop',
    brief: 'Post a 15-30s reel showcasing Aura Plus Plus with #AuraPlusPlus',
    type: 'activation',
    platforms: ['instagram'],
    targetCreators: 100,
    maxRatePerReelInr: 1000,
    minFollowers: 500,
    maxFollowers: 1000,
    hashtag: '#AuraPlusPlus',
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.value.budgetInr, 100000);
    assert.equal(res.value.targetCreators, 100);
    assert.equal(res.value.maxRatePerReelInr, 1000);
    assert.equal(res.value.minFollowers, 500);
    assert.equal(res.value.maxFollowers, 1000);
    assert.equal(res.value.hashtag, '#AuraPlusPlus');
    assert.equal(res.value.autoMatch, true);
  }
});

test('creator eligibility enforces follower range and max reel rate cap', () => {
  const campaign = { minFollowers: 500, maxFollowers: 1000, maxRatePerReelInr: 1000 };
  assert.equal(isCreatorEligibleForCampaign(campaign, { followers: 750, perReelInr: 900 }), true);
  assert.equal(isCreatorEligibleForCampaign(campaign, { followers: 750, perReelInr: 1000 }), true);
  assert.equal(isCreatorEligibleForCampaign(campaign, { followers: 750, perReelInr: 1500 }), false);
  assert.equal(isCreatorEligibleForCampaign(campaign, { followers: 400, perReelInr: 500 }), false);
  assert.equal(isCreatorEligibleForCampaign(campaign, { followers: 2500, perReelInr: 500 }), false);
});

test('MCP server exposes all 6 agentic brand tools', () => {
  const names = MCP_TOOLS.map((t) => t.name);
  assert.deepEqual(names, [
    'rava_create_campaign',
    'rava_list_campaigns',
    'rava_get_campaign_performance',
    'rava_sync_campaign_reels',
    'rava_send_creator_feedback',
    'rava_release_payout',
  ]);
});
