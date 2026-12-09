import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { db } from '../utils/firebase';
import { runAgent } from '../conductor/agent';
import { computeCommissionSplit } from '../services/deals';

const FB_GRAPH = 'https://graph.facebook.com/v21.0';

export type InstagramInboundEvent =
  | {
      kind: 'dm';
      senderId: string;
      recipientId: string;
      text: string;
      messageId: string;
    }
  | {
      kind: 'comment' | 'mention';
      commentId: string;
      mediaId: string;
      fromId: string;
      fromUsername: string;
      text: string;
    };

export interface IntroRequest {
  id: string;
  brandUid: string;
  brandId: string;
  creatorUid: string;
  campaignId: string;
  amountInr: number;
  note: string;
  brandOptIn: boolean;
  creatorOptIn: boolean;
  status: 'pending' | 'connected' | 'declined';
  dealId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Constant-time HMAC-SHA256 verification of Meta's X-Hub-Signature-256 header. */
export function verifyMetaSignature(
  rawBody: string | Buffer,
  signatureHeader: string | undefined,
  appSecret: string | undefined,
): boolean {
  if (!appSecret) return true; // Dev mode when secret not set
  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) return false;
  const expected = 'sha256=' + crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');
  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/** Pure parser for Meta Instagram Webhook payloads (DMs, comments, and @mentions). */
export function parseInstagramEvents(payload: unknown): InstagramInboundEvent[] {
  const out: InstagramInboundEvent[] = [];
  const root = payload as {
    object?: string;
    entry?: Array<{
      messaging?: Array<{
        sender?: { id?: string };
        recipient?: { id?: string };
        message?: { mid?: string; text?: string; is_echo?: boolean };
      }>;
      changes?: Array<{
        field?: string;
        value?: {
          id?: string;
          comment_id?: string;
          media_id?: string;
          media?: { id?: string };
          from?: { id?: string; username?: string };
          text?: string;
        };
      }>;
    }>;
  };

  if (!Array.isArray(root?.entry)) return out;

  for (const entry of root.entry) {
    // 1. Direct Messages
    for (const m of entry.messaging ?? []) {
      if (m.message?.is_echo) continue; // Prevent self-reply loop
      const text = (m.message?.text ?? '').trim();
      const senderId = m.sender?.id ?? '';
      const recipientId = m.recipient?.id ?? '';
      if (!text || !senderId) continue;
      out.push({
        kind: 'dm',
        senderId,
        recipientId,
        text,
        messageId: m.message?.mid ?? crypto.randomUUID(),
      });
    }

    // 2. Public Comments & @mentions
    for (const ch of entry.changes ?? []) {
      const field = ch.field;
      if (field !== 'comments' && field !== 'mentions') continue;
      const v = ch.value ?? {};
      const commentId = v.id ?? v.comment_id ?? '';
      const text = (v.text ?? '').trim();
      if (!commentId || !text) continue;
      out.push({
        kind: field === 'mentions' ? 'mention' : 'comment',
        commentId,
        mediaId: v.media?.id ?? v.media_id ?? '',
        fromId: v.from?.id ?? '',
        fromUsername: v.from?.username ?? 'creator',
        text,
      });
    }
  }

  return out;
}

/** Pure state transition for Boardy-style double-opt-in intros. */
export function applyIntroResponse(
  intro: Pick<IntroRequest, 'brandOptIn' | 'creatorOptIn' | 'status'>,
  actor: 'brand' | 'creator',
  accept: boolean,
): { brandOptIn: boolean; creatorOptIn: boolean; status: 'pending' | 'connected' | 'declined' } {
  if (!accept) {
    return {
      brandOptIn: actor === 'brand' ? false : intro.brandOptIn,
      creatorOptIn: actor === 'creator' ? false : intro.creatorOptIn,
      status: 'declined',
    };
  }
  const brandOptIn = actor === 'brand' ? true : intro.brandOptIn;
  const creatorOptIn = actor === 'creator' ? true : intro.creatorOptIn;
  return {
    brandOptIn,
    creatorOptIn,
    status: brandOptIn && creatorOptIn ? 'connected' : 'pending',
  };
}

/** Build Boardy-style public comment reply + Private Reply DM text for comments/mentions. */
export function buildCommentAutoReply(ev: Extract<InstagramInboundEvent, { kind: 'comment' | 'mention' }>): {
  publicReply: string;
  privateDm: string;
} {
  const lower = ev.text.toLowerCase();
  const handle = ev.fromUsername ? `@${ev.fromUsername}` : 'there';

  if (lower.includes('worth') || lower.includes('rate') || lower.includes('value')) {
    return {
      publicReply: `Sent your creator worth breakdown to your DMs ${handle} — check your requests.`,
      privateDm: `Hey ${handle}! I'm Rava — your AI super-connector for brand deals. Check your live Instagram worth & brand rate card here: https://rava.one/myvalue?handle=${encodeURIComponent(ev.fromUsername)} — or tell me your niche & minimum reel rate and I'll match you with live brand campaigns!`,
    };
  }

  if (lower.includes('brand') || lower.includes('campaign') || lower.includes('hire')) {
    return {
      publicReply: `On it ${handle} — dropped you a DM to match you with vetted Indian creators.`,
      privateDm: `Hey ${handle}! Tell me your brand, target creator count, follower range, and budget per reel — I'll shortlist matching creators on Rava right away (or launch directly at https://app.rava.one).`,
    };
  }

  return {
    publicReply: `Just slid into your DMs ${handle} — let's get you connected.`,
    privateDm: `Hey ${handle}! I'm Rava (@rava.one) — I connect Indian creators & brands directly with zero agency fluff. Reply with "creator" (for brand deals & your rate card) or "brand" (to launch a creator campaign).`,
  };
}

function getBotCredentials() {
  const token = (process.env.INSTAGRAM_BOT_TOKEN || process.env.META_DISCOVERY_TOKEN || '').trim();
  const igId = (process.env.INSTAGRAM_BOT_IG_ID || process.env.META_DISCOVERY_IG_ID || '').trim();
  return { token, igId };
}

async function sendInstagramDm(recipientId: string, text: string): Promise<void> {
  const { token, igId } = getBotCredentials();
  if (!token || !igId) return;
  await fetch(`${FB_GRAPH}/${igId}/messages?access_token=${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      recipient: { id: recipientId },
      message: { text: text.slice(0, 950) },
    }),
  }).catch(() => {});
}

async function sendPrivateReplyToComment(commentId: string, text: string): Promise<void> {
  const { token, igId } = getBotCredentials();
  if (!token || !igId) return;
  await fetch(`${FB_GRAPH}/${igId}/messages?access_token=${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      recipient: { comment_id: commentId },
      message: { text: text.slice(0, 950) },
    }),
  }).catch(() => {});
}

async function replyPubliclyToComment(commentId: string, message: string): Promise<void> {
  const { token } = getBotCredentials();
  if (!token) return;
  await fetch(`${FB_GRAPH}/${commentId}/replies?access_token=${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: message.slice(0, 280) }),
  }).catch(() => {});
}

/** GET /api/instagram/webhook — Meta Webhook Verification */
export function instagramVerify(req: Request, res: Response) {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  const expected = (
    process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN ||
    process.env.WHATSAPP_VERIFY_TOKEN ||
    'rava-ig-verify-token'
  ).trim();

  if (mode === 'subscribe' && token === expected && typeof challenge === 'string') {
    return res.status(200).send(challenge);
  }
  return res.status(403).json({ message: 'Webhook verification failed' });
}

/** POST /api/instagram/webhook — Live Meta Instagram DMs, Comments & @mentions */
export async function instagramWebhook(req: Request, res: Response) {
  const appSecret = (process.env.INSTAGRAM_APP_SECRET || '').trim();
  const sig = req.header('x-hub-signature-256');
  if (appSecret && sig) {
    const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
    if (!verifyMetaSignature(raw, sig, appSecret)) {
      return res.status(401).json({ message: 'Invalid webhook signature' });
    }
  }

  const events = parseInstagramEvents(req.body);
  // Acknowledge Meta immediately (<200ms) while processing events
  res.status(200).json({ received: events.length });

  for (const ev of events) {
    try {
      await db()
        .collection('instagramEvents')
        .doc(crypto.randomUUID())
        .set({ ...ev, receivedAt: new Date().toISOString() })
        .catch(() => {});

      if (ev.kind === 'comment' || ev.kind === 'mention') {
        const { publicReply, privateDm } = buildCommentAutoReply(ev);
        await Promise.all([
          replyPubliclyToComment(ev.commentId, publicReply),
          sendPrivateReplyToComment(ev.commentId, privateDm),
        ]);
        continue;
      }

      if (ev.kind !== 'dm') continue;
      // DM event -> Route to unified Conductor AI agent
      const socialSnap = await db()
        .collection('socialAccounts')
        .where('platform', '==', 'instagram')
        .where('platformUserId', '==', ev.senderId)
        .limit(1)
        .get();

      const uid = socialSnap.empty ? `ig_${ev.senderId}` : String(socialSnap.docs[0].data().uid);
      const threadId = `ig_dm_${ev.senderId}`;
      const result = await runAgent({
        uid,
        role: 'influencer',
        channel: 'instagram',
        threadId,
        text: ev.text,
      });
      await sendInstagramDm(ev.senderId, result.reply);
    } catch (err) {
      console.error('[instagram/webhook] event processing error:', err);
    }
  }
}

/** Create a Boardy-style double-opt-in intro between a Brand and a Creator. */
export async function createIntroRequest(input: {
  brandUid: string;
  brandId: string;
  creatorUid: string;
  campaignId: string;
  amountInr: number;
  note: string;
  initiator: 'brand' | 'creator';
}): Promise<IntroRequest> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const intro: IntroRequest = {
    id,
    brandUid: input.brandUid,
    brandId: input.brandId,
    creatorUid: input.creatorUid,
    campaignId: input.campaignId,
    amountInr: Math.max(0, Math.round(input.amountInr)),
    note: input.note.slice(0, 500),
    brandOptIn: input.initiator === 'brand',
    creatorOptIn: input.initiator === 'creator',
    status: 'pending',
    dealId: null,
    createdAt: now,
    updatedAt: now,
  };
  await db().collection('introRequests').doc(id).set(intro);
  return intro;
}

/** Record Brand or Creator opt-in; when BOTH opt in, auto-create the accepted Rava deal with 10% split. */
export async function respondToIntroRequest(
  introId: string,
  actor: 'brand' | 'creator',
  accept: boolean,
): Promise<IntroRequest> {
  const ref = db().collection('introRequests').doc(introId);
  const doc = await ref.get();
  if (!doc.exists) throw new Error('Intro request not found');
  const current = doc.data() as IntroRequest;
  const next = applyIntroResponse(current, actor, accept);
  const now = new Date().toISOString();

  let dealId = current.dealId;
  if (next.status === 'connected' && !dealId) {
    dealId = crypto.randomUUID();
    const split = computeCommissionSplit(current.amountInr);
    await db().collection('deals').doc(dealId).set({
      campaignId: current.campaignId,
      brandId: current.brandId,
      influencerUid: current.creatorUid,
      stage: 'accepted',
      amountInr: split.grossAmountInr,
      grossAmountInr: split.grossAmountInr,
      platformFeeInr: split.platformFeeInr,
      creatorNetInr: split.creatorNetInr,
      commissionRate: split.commissionRate,
      introRequestId: introId,
      deliverables: [],
      createdAt: now,
      updatedAt: now,
    });
  }

  const updated: IntroRequest = {
    ...current,
    ...next,
    dealId,
    updatedAt: now,
  };
  await ref.update({
    brandOptIn: updated.brandOptIn,
    creatorOptIn: updated.creatorOptIn,
    status: updated.status,
    dealId: updated.dealId,
    updatedAt: now,
  });
  return updated;
}
