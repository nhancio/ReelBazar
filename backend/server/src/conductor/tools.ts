import { db } from '../utils/firebase';
import { normalizeRole } from '../middleware/auth';
import { validateCampaignInput } from '../services/campaigns';
import { canTransition, syncLedgerForDealStage } from '../services/deals';
import { requestPayout } from '../services/ledger';
import { linkSocialAccount } from '../services/social';
import { validateComplianceInput } from '../services/compliance';
import type { DealStage } from '@reelbazaar/config';
import type { LlmTool } from './llm';

export type ToolContext = { uid: string; role: 'influencer' | 'brand'; channel: 'web' | 'whatsapp' | 'linkedin' | 'instagram' };

export interface ToolDef {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  consequential: boolean;
  run(ctx: ToolContext, args: Record<string, unknown>): Promise<unknown>;
}

const obj = (properties: Record<string, unknown>, required: string[] = []) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
});
const str = (description: string) => ({ type: 'string', description });
const num = (description: string) => ({ type: 'number', description });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function myBrandIds(uid: string): Promise<string[]> {
  const snap = await db().collection('brandMembers').where('uid', '==', uid).get();
  return snap.docs.map((d) => d.data().brandId as string);
}

async function sendEmail(uid: string, to: string, subject: string, body: string): Promise<{ sent: boolean; simulated: boolean }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (apiKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.EMAIL_FROM || 'conductor@rava.one', to, subject, text: body }),
    });
    if (!res.ok) throw new Error(`Email send failed (${res.status})`);
    return { sent: true, simulated: false };
  }
  await db().collection('outbox').add({ uid, to, subject, body, status: 'simulated', createdAt: new Date().toISOString() });
  return { sent: false, simulated: true };
}

export const tools: ToolDef[] = [
  {
    name: 'get_my_profile',
    description: 'Get the current user profile: role, name, niches and brand name.',
    parameters: obj({}),
    consequential: false,
    async run(ctx) {
      const doc = await db().collection('users').doc(ctx.uid).get();
      const data = doc.data() ?? {};
      return {
        uid: ctx.uid,
        role: normalizeRole(data),
        name: data.name ?? null,
        brandName: data.brandName ?? null,
        niches: data.interests ?? [],
      };
    },
  },
  {
    name: 'get_my_deals',
    description: 'List my deals (as creator or as brand) with stage, amount, deadline and campaign id.',
    parameters: obj({}),
    consequential: false,
    async run(ctx) {
      const seen = new Map<string, Record<string, unknown>>();
      const asCreator = await db().collection('deals').where('influencerUid', '==', ctx.uid).get();
      for (const d of asCreator.docs) seen.set(d.id, { id: d.id, ...d.data() });
      for (const brandId of await myBrandIds(ctx.uid)) {
        const asBrand = await db().collection('deals').where('brandId', '==', brandId).get();
        for (const d of asBrand.docs) seen.set(d.id, { id: d.id, ...d.data() });
      }
      return [...seen.values()];
    },
  },
  {
    name: 'get_my_payouts',
    description: 'Get my earnings ledger entries and available/pending/paid balance.',
    parameters: obj({}),
    consequential: false,
    async run(ctx) {
      const snap = await db().collection('ledger').where('uid', '==', ctx.uid).get();
      const entries = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      return { entries };
    },
  },
  {
    name: 'get_my_social_stats',
    description: 'Get my connected social accounts with followers and engagement.',
    parameters: obj({}),
    consequential: false,
    async run(ctx) {
      const snap = await db().collection('socialAccounts').where('uid', '==', ctx.uid).get();
      return snap.docs.map((d) => {
        const { accessTokenEnc, refreshTokenEnc, ...rest } = d.data();
        void accessTokenEnc;
        void refreshTokenEnc;
        return { id: d.id, ...rest };
      });
    },
  },
  {
    name: 'search_brands',
    description: 'Search brand profiles by name.',
    parameters: obj({ query: str('Brand name prefix') }, ['query']),
    consequential: false,
    async run(_ctx, args) {
      const q = String(args.query ?? '').trim().slice(0, 80);
      if (!q) return [];
      const snap = await db()
        .collection('brands')
        .where('name', '>=', q)
        .where('name', '<=', q + '\uf8ff')
        .limit(10)
        .get();
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
  },
  {
    name: 'find_creators',
    description: 'Find influencer profiles, optionally filtered by niche.',
    parameters: obj({ niche: str('Niche such as fashion or beauty') }),
    consequential: false,
    async run(_ctx, args) {
      const niche = String(args.niche ?? '').toLowerCase();
      const snap = await db().collection('users').limit(200).get();
      return snap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as Record<string, unknown>)
        .filter((u) => normalizeRole(u) === 'influencer')
        .filter((u) => {
          if (!niche) return true;
          const niches = ((u.interests as string[] | undefined) ?? []).map((n) => n.toLowerCase());
          return niches.includes(niche);
        })
        .slice(0, 10);
    },
  },
  {
    name: 'get_campaign',
    description: 'Get one campaign by id.',
    parameters: obj({ campaignId: str('Campaign id') }, ['campaignId']),
    consequential: false,
    async run(_ctx, args) {
      const doc = await db().collection('campaigns').doc(String(args.campaignId)).get();
      return doc.exists ? { id: doc.id, ...doc.data() } : null;
    },
  },
  {
    name: 'get_compliance_status',
    description: 'Get my compliance documents and their statuses.',
    parameters: obj({}),
    consequential: false,
    async run(ctx) {
      const snap = await db().collection('complianceDocs').where('uid', '==', ctx.uid).get();
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
  },
  {
    name: 'draft_outreach_email',
    description: 'Draft a brand-deal outreach email and save it as a draft for review.',
    parameters: obj({ to: str('Recipient email'), subject: str('Subject'), body: str('Email body') }, ['to', 'subject', 'body']),
    consequential: true,
    async run(ctx, args) {
      const to = String(args.to ?? '').trim();
      const subject = String(args.subject ?? '').trim().slice(0, 200);
      const body = String(args.body ?? '').trim().slice(0, 5000);
      if (!EMAIL_RE.test(to)) throw new Error('Invalid recipient email');
      if (!subject || !body) throw new Error('subject and body are required');
      const ref = await db().collection('outreachDrafts').add({ uid: ctx.uid, to, subject, body, createdAt: new Date().toISOString() });
      return { draftId: ref.id, to, subject, body };
    },
  },
  {
    name: 'send_email',
    description: 'Send an outreach email. Requires user approval before it runs.',
    parameters: obj({ to: str('Recipient email'), subject: str('Subject'), body: str('Email body') }, ['to', 'subject', 'body']),
    consequential: true,
    async run(ctx, args) {
      const to = String(args.to ?? '').trim();
      const subject = String(args.subject ?? '').trim().slice(0, 200);
      const body = String(args.body ?? '').trim().slice(0, 5000);
      if (!EMAIL_RE.test(to)) throw new Error('Invalid recipient email');
      if (!subject || !body) throw new Error('subject and body are required');
      return sendEmail(ctx.uid, to, subject, body);
    },
  },
  {
    name: 'create_campaign',
    description: 'Create a brand campaign (activation or product launch). Brand accounts only.',
    parameters: obj(
      {
        title: str('Campaign title'),
        brief: str('Campaign brief'),
        budgetInr: num('Budget in INR'),
        type: str('activation or product_launch'),
      },
      ['title', 'brief', 'budgetInr', 'type'],
    ),
    consequential: true,
    async run(ctx, args) {
      if (ctx.role !== 'brand') throw new Error('Only brand accounts can create campaigns');
      const brandIds = await myBrandIds(ctx.uid);
      if (!brandIds.length) throw new Error('Create your brand profile first');
      const parsed = validateCampaignInput(args);
      if (!parsed.ok) throw new Error(parsed.errors.join('; '));
      const campaign = { brandId: brandIds[0], ...parsed.value, status: 'draft', createdAt: new Date().toISOString() };
      const ref = await db().collection('campaigns').add(campaign);
      return { id: ref.id, ...campaign };
    },
  },
  {
    name: 'update_deal_stage',
    description: 'Move a deal to a new stage (e.g. accept, submit, approve).',
    parameters: obj({ dealId: str('Deal id'), stage: str('Next stage') }, ['dealId', 'stage']),
    consequential: true,
    async run(ctx, args) {
      const ref = db().collection('deals').doc(String(args.dealId));
      const doc = await ref.get();
      if (!doc.exists) throw new Error('Deal not found');
      const deal = doc.data() as { influencerUid: string; brandId: string; stage: DealStage; amountInr: number };
      const brandIds = await myBrandIds(ctx.uid);
      const actor = deal.influencerUid === ctx.uid ? 'influencer' : brandIds.includes(deal.brandId) ? 'brand' : null;
      if (!actor) throw new Error('Not your deal');
      const next = String(args.stage) as DealStage;
      if (!canTransition(deal.stage, next, actor)) throw new Error(`Cannot move ${deal.stage} -> ${next} as ${actor}`);
      await syncLedgerForDealStage(ref.id, deal.influencerUid, next, deal.amountInr);
      await ref.update({ stage: next, updatedAt: new Date().toISOString() });
      return { id: ref.id, stage: next };
    },
  },
  {
    name: 'add_compliance_doc',
    description: 'Add a compliance document (tax id, contract, disclosure).',
    parameters: obj({ kind: str('tax_id, contract, disclosure or other'), title: str('Document title') }, ['kind', 'title']),
    consequential: true,
    async run(ctx, args) {
      const parsed = validateComplianceInput(args);
      if (!parsed.ok) throw new Error(parsed.errors.join('; '));
      const doc = { uid: ctx.uid, ...parsed.value, status: 'submitted', createdAt: new Date().toISOString() };
      const ref = await db().collection('complianceDocs').add(doc);
      return { id: ref.id, ...doc };
    },
  },
  {
    name: 'request_payout',
    description: 'Request a payout of available earnings to my payout account.',
    parameters: obj({ amountInr: num('Amount in INR') }, ['amountInr']),
    consequential: true,
    async run(ctx, args) {
      return requestPayout(ctx.uid, Number(args.amountInr), null);
    },
  },
  {
    name: 'link_social_account',
    description: 'Link an Instagram, X or LinkedIn handle to my profile.',
    parameters: obj({ platform: str('instagram, x or linkedin'), handle: str('Handle without @') }, ['platform', 'handle']),
    consequential: true,
    async run(ctx, args) {
      const platform = String(args.platform) as 'instagram' | 'x' | 'linkedin';
      if (!['instagram', 'x', 'linkedin'].includes(platform)) throw new Error('Unsupported platform');
      const handle = String(args.handle ?? '').trim().replace(/^@/, '').slice(0, 60);
      if (!handle) throw new Error('handle is required');
      return linkSocialAccount(ctx.uid, platform, handle, 'manual');
    },
  },
];

export function getTool(name: string): ToolDef | undefined {
  return tools.find((t) => t.name === name);
}

export function llmTools(): LlmTool[] {
  return tools.map(({ name, description, parameters }) => ({ name, description, parameters }));
}
