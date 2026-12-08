import type { Campaign, CampaignType, SocialPlatform } from '@reelbazaar/config';

export interface CampaignInput {
  title: string;
  brief: string;
  budgetInr: number;
  type: CampaignType;
  deliverables: string[];
  niches: string[];
  platforms: SocialPlatform[];
  startDate: string | null;
  endDate: string | null;
  targetCreators: number | null;
  maxRatePerReelInr: number | null;
  minFollowers: number | null;
  maxFollowers: number | null;
  hashtag: string | null;
  autoMatch: boolean;
}

const TYPES: CampaignType[] = ['activation', 'product_launch'];
const PLATFORMS: SocialPlatform[] = ['instagram', 'x', 'linkedin'];

function cleanStringArray(value: unknown, maxItems: number, maxLength: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === 'string')
    .map((v) => v.trim())
    .filter(Boolean)
    .slice(0, maxItems)
    .map((v) => v.slice(0, maxLength));
}

export function validateCampaignInput(
  body: unknown,
): { ok: true; value: CampaignInput } | { ok: false; errors: string[] } {
  const b = (body ?? {}) as Record<string, unknown>;
  const errors: string[] = [];

  const title = typeof b.title === 'string' ? b.title.trim() : '';
  if (!title || title.length > 120) errors.push('title must be 1-120 characters');

  const brief = typeof b.brief === 'string' ? b.brief.trim() : '';
  if (!brief || brief.length > 2000) errors.push('brief must be 1-2000 characters');

  const optPosInt = (v: unknown): number | null => {
    if (v === undefined || v === null || v === '') return null;
    const n = Number(v);
    return Number.isInteger(n) && n > 0 ? n : null;
  };
  const targetCreators = optPosInt(b.targetCreators);
  const maxRatePerReelInr = optPosInt(b.maxRatePerReelInr);
  const minFollowers = optPosInt(b.minFollowers);
  const maxFollowers = optPosInt(b.maxFollowers);
  if (minFollowers && maxFollowers && minFollowers > maxFollowers) {
    errors.push('minFollowers cannot exceed maxFollowers');
  }

  const rawBudget =
    b.budgetInr !== undefined && b.budgetInr !== null && b.budgetInr !== ''
      ? Number(b.budgetInr)
      : targetCreators && maxRatePerReelInr
        ? targetCreators * maxRatePerReelInr
        : NaN;
  const budgetInr = Math.round(rawBudget);
  if (!Number.isInteger(budgetInr) || budgetInr <= 0) errors.push('budgetInr must be a positive integer');

  const type = b.type as CampaignType;
  if (!TYPES.includes(type)) errors.push('type must be activation or product_launch');

  const platforms = cleanStringArray(b.platforms, 3, 20).filter((p): p is SocialPlatform =>
    PLATFORMS.includes(p as SocialPlatform),
  );

  const date = (v: unknown): string | null => {
    if (typeof v !== 'string' || !v) return null;
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  };

  if (errors.length) return { ok: false, errors };

  return {
    ok: true,
    value: {
      title,
      brief,
      budgetInr,
      type,
      deliverables: cleanStringArray(b.deliverables, 20, 200),
      niches: cleanStringArray(b.niches, 10, 40).map((n) => n.toLowerCase()),
      platforms,
      startDate: date(b.startDate),
      endDate: date(b.endDate),
      targetCreators,
      maxRatePerReelInr,
      minFollowers,
      maxFollowers,
      hashtag: typeof b.hashtag === 'string' && b.hashtag.trim() ? b.hashtag.trim().slice(0, 60) : null,
      autoMatch: b.autoMatch !== false,
    },
  };
}

/** Checks whether a creator matches programmatic follower range & reel rate cap. */
export function isCreatorEligibleForCampaign(
  campaign: {
    minFollowers?: number | null;
    maxFollowers?: number | null;
    maxRatePerReelInr?: number | null;
  },
  creator: { followers: number; perReelInr?: number | null },
): boolean {
  if (campaign.minFollowers && creator.followers < campaign.minFollowers) return false;
  if (campaign.maxFollowers && creator.followers > campaign.maxFollowers) return false;
  if (
    campaign.maxRatePerReelInr &&
    creator.perReelInr !== undefined &&
    creator.perReelInr !== null &&
    creator.perReelInr > campaign.maxRatePerReelInr
  ) {
    return false;
  }
  return true;
}

/** 0-100 fit between a campaign and a creator profile. */
export function matchesInfluencer(
  campaign: Pick<Campaign, 'niches' | 'platforms'>,
  creator: { niches: string[]; platforms: string[] },
): number {
  const niches = new Set((campaign.niches ?? []).map((n) => n.toLowerCase()));
  const platforms = new Set(campaign.platforms ?? []);
  const nicheHits = (creator.niches ?? []).filter((n) => niches.has(n.toLowerCase())).length;
  const platformHits = (creator.platforms ?? []).filter((p) => platforms.has(p as SocialPlatform)).length;
  return Math.min(100, 50 + Math.min(50, nicheHits * 25) + platformHits * 10);
}
