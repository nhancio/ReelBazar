import { db } from '../utils/firebase';
import { matchesInfluencer } from '../services/campaigns';

export interface TriggerDeal {
  id: string;
  influencerUid: string;
  brandId: string;
  stage: string;
  deadline?: string | null;
}

export interface TriggerCampaign {
  id: string;
  brandId: string;
  title: string;
  status: string;
  niches: string[];
  platforms: string[];
  invitedUids: string[];
}

export interface TriggerCreator {
  uid: string;
  niches: string[];
  platforms: string[];
}

export interface TriggerCompliance {
  id: string;
  uid: string;
  title: string;
  status: string;
  expiresAt?: string | null;
}

export interface TriggerInput {
  now: Date;
  deals: TriggerDeal[];
  campaigns: TriggerCampaign[];
  creators: TriggerCreator[];
  compliance: TriggerCompliance[];
}

export interface TriggerPlan {
  uid: string;
  kind: string;
  payload: Record<string, unknown>;
  idempotencyKey: string;
}

const ACTIVE_STAGES = new Set(['invited', 'negotiating', 'accepted', 'in_progress']);
const DAY = 24 * 60 * 60 * 1000;

export function planTriggers(input: TriggerInput): TriggerPlan[] {
  const plans: TriggerPlan[] = [];
  const now = input.now.getTime();

  for (const deal of input.deals) {
    if (!deal.deadline || !ACTIVE_STAGES.has(deal.stage)) continue;
    const due = new Date(deal.deadline).getTime();
    if (Number.isNaN(due) || due < now || due > now + 2 * DAY) continue;
    plans.push({
      uid: deal.influencerUid,
      kind: 'deadline_reminder',
      payload: { dealId: deal.id, deadline: deal.deadline },
      idempotencyKey: `deadline:${deal.id}:${deal.deadline.slice(0, 10)}`,
    });
  }

  for (const campaign of input.campaigns) {
    if (campaign.status !== 'live') continue;
    for (const creator of input.creators) {
      if (campaign.invitedUids.includes(creator.uid)) continue;
      const score = matchesInfluencer(
        { niches: campaign.niches, platforms: campaign.platforms as never },
        { niches: creator.niches, platforms: creator.platforms },
      );
      if (score < 75) continue;
      plans.push({
        uid: creator.uid,
        kind: 'campaign_match',
        payload: { campaignId: campaign.id, brandId: campaign.brandId, title: campaign.title, score },
        idempotencyKey: `campaign:${campaign.id}:${creator.uid}`,
      });
    }
  }

  for (const doc of input.compliance) {
    if (!doc.expiresAt) continue;
    const due = new Date(doc.expiresAt).getTime();
    if (Number.isNaN(due) || due > now + 30 * DAY) continue;
    plans.push({
      uid: doc.uid,
      kind: 'compliance_expiry',
      payload: { docId: doc.id, title: doc.title, expiresAt: doc.expiresAt },
      idempotencyKey: `compliance:${doc.id}:${doc.expiresAt.slice(0, 10)}`,
    });
  }

  return plans;
}

const ADVISORY_KINDS = new Set(['deadline_reminder', 'campaign_match', 'compliance_expiry']);

/** Resolves proactive advisory items cleanly on approval instead of treating them as executable tools. */
export function resolveAdvisoryAction(action: {
  kind: string;
  payload: Record<string, unknown>;
}): { acknowledged: true; kind: string; payload: Record<string, unknown> } | null {
  if (!ADVISORY_KINDS.has(action.kind)) return null;
  return { acknowledged: true, kind: action.kind, payload: action.payload };
}

/** Loads state, plans triggers, and creates proposed actions once per idempotency key. */
export async function runTriggersOnce(now: Date = new Date()): Promise<number> {
  const [dealsSnap, campaignsSnap, usersSnap, complianceSnap] = await Promise.all([
    db().collection('deals').get(),
    db().collection('campaigns').where('status', '==', 'live').get(),
    db().collection('users').limit(500).get(),
    db().collection('complianceDocs').get(),
  ]);
  const prefsSnap = await db().collection('conductorPreferences').get();
  const optedOut = new Set(
    prefsSnap.docs.filter((d) => d.data().proactiveEnabled === false).map((d) => d.id),
  );

  const campaigns = campaignsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TriggerCampaign, 'id' | 'invitedUids'>) }));
  const inviteSnap = await db().collection('deals').get();

  const plans = planTriggers({
    now,
    deals: dealsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TriggerDeal, 'id'>) })),
    campaigns: campaigns.map((c) => ({
      ...c,
      invitedUids: inviteSnap.docs.filter((d) => d.data().campaignId === c.id).map((d) => d.data().influencerUid as string),
    })),
    creators: usersSnap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        niches: ((data.interests as string[]) ?? []).map((n) => n.toLowerCase()),
        platforms: Object.keys((data.socialPlatforms as Record<string, unknown>) ?? {}),
      };
    }),
    compliance: complianceSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TriggerCompliance, 'id'>) })),
  });

  let created = 0;
  for (const plan of plans) {
    if (optedOut.has(plan.uid)) continue;
    const ref = db().collection('conductorActions').doc(plan.idempotencyKey);
    const existing = await ref.get();
    if (existing.exists) continue;
    await ref.set({
      uid: plan.uid,
      kind: plan.kind,
      payload: plan.payload,
      status: 'proposed',
      createdAt: now.toISOString(),
    });
    created++;
  }
  return created;
}
