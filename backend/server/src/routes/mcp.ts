import crypto from 'node:crypto';
import { Router, Request, Response } from 'express';
import { db } from '../utils/firebase';
import { authMiddleware, normalizeRole, requireRegistered } from '../middleware/auth';
import { createRateLimit } from '../middleware/rateLimit';
import { isCreatorEligibleForCampaign, validateCampaignInput } from '../services/campaigns';
import { computeCommissionSplit, syncLedgerForDealStage } from '../services/deals';
import { decryptSecret } from '../utils/secrets';
import type { DealStage } from '@reelbazaar/config';

export const mcpRouter = Router();

const FB_GRAPH = 'https://graph.facebook.com/v21.0';
const MAX_KEYS_PER_BRAND = 10;
const MAX_TARGET_CREATORS = 5000;

const mcpRateLimit = createRateLimit({
  keyPrefix: 'mcp-rpc',
  windowMs: 60 * 1000,
  max: 60,
  message: 'MCP rate limit exceeded (60 requests/min). Retry shortly.',
});

const keyGenRateLimit = createRateLimit({
  keyPrefix: 'mcp-keygen',
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: 'Too many API keys generated. Try again later.',
});

async function writeMcpAudit(entry: {
  brandId: string;
  keyDocId: string;
  toolName: string;
  outcome: 'ok' | 'error';
  summary?: string;
}) {
  await db()
    .collection('mcpAuditLogs')
    .doc(crypto.randomUUID())
    .set({ ...entry, createdAt: new Date().toISOString() })
    .catch(() => {});
}

function hashApiKey(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

async function myBrandId(uid: string): Promise<string | null> {
  const snap = await db().collection('brandMembers').where('uid', '==', uid).limit(1).get();
  return snap.empty ? null : (snap.docs[0].data().brandId as string);
}

async function callerRole(uid: string): Promise<'influencer' | 'brand'> {
  const doc = await db().collection('users').doc(uid).get();
  return normalizeRole(doc.data());
}

/** Auto-match registered creators whose followers & rate card fit the campaign constraints. */
export async function autoMatchCampaignCreators(
  campaignId: string,
  brandId: string,
  campaign: {
    targetCreators?: number | null;
    maxRatePerReelInr?: number | null;
    minFollowers?: number | null;
    maxFollowers?: number | null;
    budgetInr: number;
    endDate?: string | null;
  },
): Promise<{ autoMatchedCount: number; openSlots: number; isPublic: boolean }> {
  const target = campaign.targetCreators ?? 0;
  const maxRate = campaign.maxRatePerReelInr ?? campaign.budgetInr;
  const split = computeCommissionSplit(maxRate);

  const [socialSnap, existingDealsSnap] = await Promise.all([
    db().collection('socialAccounts').where('platform', '==', 'instagram').get(),
    db().collection('deals').where('campaignId', '==', campaignId).get(),
  ]);

  const alreadyInvited = new Set(existingDealsSnap.docs.map((d) => String(d.data().influencerUid)));
  let filled = alreadyInvited.size;
  let autoMatchedCount = 0;

  for (const doc of socialSnap.docs) {
    if (target > 0 && filled >= target) break;
    const data = doc.data();
    const uid = String(data.uid || '');
    if (!uid || alreadyInvited.has(uid)) continue;

    const followers = Number(data.followers || 0);
    const perReelInr = data.ratePerReelInr !== undefined ? Number(data.ratePerReelInr) : null;
    if (!isCreatorEligibleForCampaign(campaign, { followers, perReelInr })) continue;

    const dealId = crypto.randomUUID();
    const now = new Date().toISOString();
    await db().collection('deals').doc(dealId).set({
      campaignId,
      brandId,
      influencerUid: uid,
      influencerHandle: data.handle || null,
      stage: 'invited',
      amountInr: split.grossAmountInr,
      grossAmountInr: split.grossAmountInr,
      platformFeeInr: split.platformFeeInr,
      creatorNetInr: split.creatorNetInr,
      commissionRate: split.commissionRate,
      autoMatched: true,
      deliverables: [],
      deadline: campaign.endDate ?? null,
      createdAt: now,
      updatedAt: now,
    });
    alreadyInvited.add(uid);
    filled += 1;
    autoMatchedCount += 1;
  }

  const openSlots = target > 0 ? Math.max(0, target - filled) : 0;
  const isPublic = target === 0 || openSlots > 0;
  await db().collection('campaigns').doc(campaignId).update({
    filledSlots: filled,
    openSlots,
    isPublic,
    updatedAt: new Date().toISOString(),
  });

  return { autoMatchedCount, openSlots, isPublic };
}

/** Poll Meta Graph API v21.0 for newly posted reels by connected creators in a campaign. */
async function syncCampaignReelsFromMeta(campaignId: string, hashtag: string | null) {
  const dealsSnap = await db().collection('deals').where('campaignId', '==', campaignId).get();
  const tag = hashtag ? hashtag.replace(/^#/, '').toLowerCase() : null;
  let syncedReels = 0;
  let checkedCreators = 0;

  for (const dealDoc of dealsSnap.docs) {
    const deal = dealDoc.data();
    const uid = String(deal.influencerUid || '');
    if (!uid) continue;

    const socialSnap = await db()
      .collection('socialAccounts')
      .where('uid', '==', uid)
      .where('platform', '==', 'instagram')
      .limit(1)
      .get();
    if (socialSnap.empty) continue;
    const social = socialSnap.docs[0].data();
    if (!social.encryptedAccessToken || !social.platformUserId) continue;

    checkedCreators += 1;
    try {
      const token = decryptSecret(String(social.encryptedAccessToken));
      const mediaUrl = `${FB_GRAPH}/${social.platformUserId}/media?fields=id,caption,media_type,permalink,timestamp,like_count,comments_count&limit=15&access_token=${encodeURIComponent(token)}`;
      const mediaRes = await fetch(mediaUrl);
      if (!mediaRes.ok) continue;
      const mediaJson = (await mediaRes.json()) as { data?: Array<Record<string, unknown>> };
      const items = (mediaJson.data ?? []).filter((m) => {
        if (m.media_type !== 'VIDEO' && m.media_type !== 'REELS') return false;
        if (!tag) return true;
        return String(m.caption || '').toLowerCase().includes(tag);
      });
      if (!items.length) continue;

      const latest = items[0];
      let views = 0;
      let reach = 0;
      try {
        const insUrl = `${FB_GRAPH}/${latest.id}/insights?metric=plays,reach,saved,shares&access_token=${encodeURIComponent(token)}`;
        const insRes = await fetch(insUrl);
        if (insRes.ok) {
          const insJson = (await insRes.json()) as {
            data?: Array<{ name: string; values?: Array<{ value: number }> }>;
          };
          for (const metric of insJson.data ?? []) {
            if (metric.name === 'plays') views = Number(metric.values?.[0]?.value ?? 0);
            if (metric.name === 'reach') reach = Number(metric.values?.[0]?.value ?? 0);
          }
        }
      } catch {
        // Insights optional if account hasn't enabled metric yet
      }

      await dealDoc.ref.update({
        trackedReel: {
          mediaId: String(latest.id),
          permalink: String(latest.permalink || ''),
          caption: String(latest.caption || '').slice(0, 300),
          views,
          reach,
          likes: Number(latest.like_count ?? 0),
          comments: Number(latest.comments_count ?? 0),
          syncedAt: new Date().toISOString(),
        },
        stage: deal.stage === 'in_progress' || deal.stage === 'accepted' ? 'submitted' : deal.stage,
        updatedAt: new Date().toISOString(),
      });
      syncedReels += 1;
    } catch {
      // Skip creator on token/network error without failing the batch
    }
  }

  return { checkedCreators, syncedReels };
}

// ============================================================================
// Brand API Key Management (Firebase Auth — for Brand Workspace UI)
// ============================================================================

mcpRouter.get('/keys', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    if ((await callerRole(uid)) !== 'brand') return res.status(403).json({ message: 'Brand accounts only' });
    const brandId = await myBrandId(uid);
    if (!brandId) return res.json({ keys: [] });

    const snap = await db().collection('brandApiKeys').where('brandId', '==', brandId).get();
    const keys = snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          label: data.label,
          prefix: data.prefix,
          createdAt: data.createdAt,
          lastUsedAt: data.lastUsedAt ?? null,
        };
      })
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    res.json({ keys });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

mcpRouter.post('/keys', keyGenRateLimit, authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    if ((await callerRole(uid)) !== 'brand') return res.status(403).json({ message: 'Brand accounts only' });
    const brandId = await myBrandId(uid);
    if (!brandId) return res.status(400).json({ message: 'Create your brand profile first' });

    const existingSnap = await db().collection('brandApiKeys').where('brandId', '==', brandId).get();
    if (existingSnap.size >= MAX_KEYS_PER_BRAND) {
      return res.status(400).json({ message: `Maximum of ${MAX_KEYS_PER_BRAND} active API keys allowed per brand. Revoke an unused key first.` });
    }

    const label = String(req.body?.label || 'Default Agent Key').trim().slice(0, 60);
    const rawKey = `rava_sk_${crypto.randomBytes(24).toString('hex')}`;
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    await db().collection('brandApiKeys').doc(id).set({
      brandId,
      createdBy: uid,
      label,
      prefix: rawKey.slice(0, 14),
      keyHash: hashApiKey(rawKey),
      createdAt: now,
      lastUsedAt: null,
    });

    res.status(201).json({
      id,
      label,
      prefix: rawKey.slice(0, 14),
      apiKey: rawKey,
      createdAt: now,
    });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

mcpRouter.delete('/keys/:id', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    const brandId = await myBrandId(uid);
    const doc = await db().collection('brandApiKeys').doc(req.params.id).get();
    if (!doc.exists || doc.data()?.brandId !== brandId) {
      return res.status(404).json({ message: 'API key not found' });
    }
    await doc.ref.delete();
    res.json({ ok: true });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

// ============================================================================
// Rava Brand MCP Server (JSON-RPC 2.0 over HTTP — Bearer rava_sk_...)
// ============================================================================

export const MCP_TOOLS = [
  {
    name: 'rava_create_campaign',
    description:
      'Create a programmatic influencer campaign on Rava. Auto-tags matching registered creators (by follower range and max reel rate) and opens remaining slots publicly. Rava charges a 10% platform commission.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Campaign title, e.g. "Aura Plus Plus Reel Drop"' },
        brief: { type: 'string', description: 'Deliverable instructions and talking points for creators' },
        targetCreators: { type: 'integer', description: 'Total number of creators wanted, e.g. 100 or 1000' },
        maxRatePerReelInr: { type: 'integer', description: 'Maximum INR payout per reel, e.g. 1000' },
        budgetInr: { type: 'integer', description: 'Optional total budget in INR (auto-computed as targetCreators * maxRatePerReelInr if omitted)' },
        minFollowers: { type: 'integer', description: 'Minimum creator follower count, e.g. 500' },
        maxFollowers: { type: 'integer', description: 'Maximum creator follower count, e.g. 1000' },
        hashtag: { type: 'string', description: 'Campaign hashtag/mention for automatic Meta reel tracking, e.g. "#AuraPlusPlus"' },
        niches: { type: 'array', items: { type: 'string' }, description: 'Target creator niches' },
        autoMatch: { type: 'boolean', description: 'Auto-invite matching registered creators immediately (default true)' },
      },
      required: ['title', 'brief', 'targetCreators', 'maxRatePerReelInr'],
    },
  },
  {
    name: 'rava_list_campaigns',
    description: 'List all campaigns for this brand with filled/open slots, budget, and status.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'rava_get_campaign_performance',
    description: 'Get per-creator deals, tracked Meta reel metrics (views, reach, likes, comments), and feedback for a campaign.',
    inputSchema: {
      type: 'object',
      properties: { campaignId: { type: 'string' } },
      required: ['campaignId'],
    },
  },
  {
    name: 'rava_sync_campaign_reels',
    description: 'Poll Meta Instagram Graph API for all connected creators in a campaign to detect posted reels and sync live views/reach/likes.',
    inputSchema: {
      type: 'object',
      properties: { campaignId: { type: 'string' } },
      required: ['campaignId'],
    },
  },
  {
    name: 'rava_send_creator_feedback',
    description: 'Send brand feedback to a creator on their reel and optionally approve or request a revision.',
    inputSchema: {
      type: 'object',
      properties: {
        dealId: { type: 'string' },
        feedback: { type: 'string' },
        action: { type: 'string', enum: ['comment', 'approve', 'revision'] },
      },
      required: ['dealId', 'feedback'],
    },
  },
  {
    name: 'rava_release_payout',
    description: 'Release payout for an approved creator deal (90% net to creator, 10% Rava platform commission).',
    inputSchema: {
      type: 'object',
      properties: { dealId: { type: 'string' } },
      required: ['dealId'],
    },
  },
] as const;

async function resolveBrandFromBearer(req: Request): Promise<{ brandId: string; keyDocId: string } | null> {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token.startsWith('rava_sk_')) return null;

  const snap = await db()
    .collection('brandApiKeys')
    .where('keyHash', '==', hashApiKey(token))
    .limit(1)
    .get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  await doc.ref.update({ lastUsedAt: new Date().toISOString() }).catch(() => {});
  return { brandId: String(doc.data().brandId), keyDocId: doc.id };
}

mcpRouter.post('/', mcpRateLimit, async (req: Request, res: Response) => {
  const { jsonrpc = '2.0', id = null, method, params } = (req.body ?? {}) as {
    jsonrpc?: string;
    id?: string | number | null;
    method?: string;
    params?: Record<string, unknown>;
  };

  if (method === 'initialize') {
    return res.json({
      jsonrpc,
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'rava-brand-mcp', version: '1.0.0' },
      },
    });
  }

  if (method === 'tools/list') {
    return res.json({ jsonrpc, id, result: { tools: MCP_TOOLS } });
  }

  if (method !== 'tools/call') {
    return res.status(400).json({ jsonrpc, id, error: { code: -32601, message: `Unsupported method: ${method}` } });
  }

  const auth = await resolveBrandFromBearer(req);
  if (!auth) {
    return res.status(401).json({
      jsonrpc,
      id,
      error: { code: -32001, message: 'Missing or invalid Rava Brand API key (Authorization: Bearer rava_sk_...)' },
    });
  }

  const toolName = String(params?.name || '');
  const args = (params?.arguments ?? {}) as Record<string, unknown>;

  try {
    let payload: unknown;

    if (toolName === 'rava_create_campaign') {
      if (args.targetCreators !== undefined && Number(args.targetCreators) > MAX_TARGET_CREATORS) {
        throw new Error(`targetCreators cannot exceed ${MAX_TARGET_CREATORS}`);
      }
      const parsed = validateCampaignInput({
        ...args,
        type: args.type || 'activation',
        platforms: args.platforms || ['instagram'],
      });
      if (!parsed.ok) {
        return res.json({
          jsonrpc,
          id,
          result: { isError: true, content: [{ type: 'text', text: parsed.errors.join('; ') }] },
        });
      }
      const campaignId = crypto.randomUUID();
      const now = new Date().toISOString();
      const budgetSplit = computeCommissionSplit(parsed.value.budgetInr);
      await db().collection('campaigns').doc(campaignId).set({
        brandId: auth.brandId,
        ...parsed.value,
        status: 'live',
        isPublic: true,
        filledSlots: 0,
        openSlots: parsed.value.targetCreators ?? 0,
        platformCommissionRate: budgetSplit.commissionRate,
        estimatedPlatformFeeInr: budgetSplit.platformFeeInr,
        createdVia: 'mcp',
        createdAt: now,
        updatedAt: now,
      });

      const matchResult = parsed.value.autoMatch
        ? await autoMatchCampaignCreators(campaignId, auth.brandId, parsed.value)
        : { autoMatchedCount: 0, openSlots: parsed.value.targetCreators ?? 0, isPublic: true };

      await writeMcpAudit({
        brandId: auth.brandId,
        keyDocId: auth.keyDocId,
        toolName,
        outcome: 'ok',
        summary: `campaign=${campaignId} budget=${parsed.value.budgetInr} matched=${matchResult.autoMatchedCount}`,
      });
      payload = {
        campaignId,
        title: parsed.value.title,
        budgetInr: parsed.value.budgetInr,
        commissionModel: {
          rate: '10%',
          estimatedPlatformFeeInr: budgetSplit.platformFeeInr,
          creatorPoolNetInr: budgetSplit.creatorNetInr,
        },
        ...matchResult,
        dashboardUrl: 'https://app.rava.one/brand',
      };
    } else if (toolName === 'rava_list_campaigns') {
      const snap = await db().collection('campaigns').where('brandId', '==', auth.brandId).get();
      payload = {
        campaigns: snap.docs.map((d) => ({ id: d.id, ...d.data() })),
      };
    } else if (toolName === 'rava_get_campaign_performance') {
      const campaignId = String(args.campaignId || '');
      const cDoc = await db().collection('campaigns').doc(campaignId).get();
      if (!cDoc.exists || cDoc.data()?.brandId !== auth.brandId) {
        throw new Error('Campaign not found');
      }
      const dealsSnap = await db().collection('deals').where('campaignId', '==', campaignId).get();
      const deals = dealsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const totalViews = deals.reduce(
        (sum, d) => sum + Number(((d as { trackedReel?: { views?: number } }).trackedReel?.views) || 0),
        0,
      );
      payload = {
        campaign: { id: cDoc.id, ...cDoc.data() },
        summary: {
          totalCreators: deals.length,
          totalViews,
        },
        deals,
      };
    } else if (toolName === 'rava_sync_campaign_reels') {
      const campaignId = String(args.campaignId || '');
      const cDoc = await db().collection('campaigns').doc(campaignId).get();
      if (!cDoc.exists || cDoc.data()?.brandId !== auth.brandId) {
        throw new Error('Campaign not found');
      }
      payload = await syncCampaignReelsFromMeta(campaignId, (cDoc.data()?.hashtag as string | null) ?? null);
    } else if (toolName === 'rava_send_creator_feedback') {
      const dealId = String(args.dealId || '');
      const feedback = String(args.feedback || '').trim();
      const action = String(args.action || 'comment');
      const dDoc = await db().collection('deals').doc(dealId).get();
      if (!dDoc.exists || dDoc.data()?.brandId !== auth.brandId) {
        throw new Error('Deal not found');
      }
      const patch: Record<string, unknown> = {
        brandFeedback: feedback,
        brandFeedbackAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      if (action === 'approve') patch.stage = 'approved';
      if (action === 'revision') patch.stage = 'in_progress';
      await dDoc.ref.update(patch);
      if (action === 'approve') {
        await syncLedgerForDealStage(dealId, String(dDoc.data()!.influencerUid), 'approved', Number(dDoc.data()!.amountInr || 0));
      }
      payload = { ok: true, dealId, stage: (patch.stage as DealStage | undefined) ?? dDoc.data()!.stage, feedback };
    } else if (toolName === 'rava_release_payout') {
      const dealId = String(args.dealId || '');
      const dDoc = await db().collection('deals').doc(dealId).get();
      if (!dDoc.exists || dDoc.data()?.brandId !== auth.brandId) {
        throw new Error('Deal not found');
      }
      const currentStage = String(dDoc.data()!.stage || '');
      if (currentStage === 'paid') {
        throw new Error('Payout already released for this deal (idempotency guard)');
      }
      if (currentStage !== 'approved' && currentStage !== 'submitted') {
        throw new Error(`Cannot release payout while deal is in stage '${currentStage}'`);
      }
      const gross = Number(dDoc.data()!.amountInr || 0);
      const split = computeCommissionSplit(gross);
      await dDoc.ref.update({
        stage: 'paid',
        grossAmountInr: split.grossAmountInr,
        platformFeeInr: split.platformFeeInr,
        creatorNetInr: split.creatorNetInr,
        updatedAt: new Date().toISOString(),
      });
      await syncLedgerForDealStage(dealId, String(dDoc.data()!.influencerUid), 'paid', gross);
      await writeMcpAudit({
        brandId: auth.brandId,
        keyDocId: auth.keyDocId,
        toolName,
        outcome: 'ok',
        summary: `deal=${dealId} gross=${split.grossAmountInr} fee=${split.platformFeeInr}`,
      });
      payload = { ok: true, dealId, stage: 'paid', ...split };
    } else {
      throw new Error(`Unknown tool: ${toolName}`);
    }

    return res.json({
      jsonrpc,
      id,
      result: {
        content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
      },
    });
  } catch (e) {
    return res.json({
      jsonrpc,
      id,
      result: {
        isError: true,
        content: [{ type: 'text', text: e instanceof Error ? e.message : 'Tool execution failed' }],
      },
    });
  }
});
