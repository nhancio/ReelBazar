import crypto from 'node:crypto';
import { Router, Request, Response } from 'express';
import { db } from '../utils/firebase';
import { authMiddleware, requireRegistered } from '../middleware/auth';
import { canTransition } from '../services/deals';
import type { DealStage } from '@reelbazaar/config';

export const dealsRouter = Router();

async function myBrandId(uid: string): Promise<string | null> {
  const snap = await db().collection('brandMembers').where('uid', '==', uid).limit(1).get();
  return snap.empty ? null : (snap.docs[0].data().brandId as string);
}

dealsRouter.get('/', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    const brandId = await myBrandId(uid);
    const asInfluencer = await db().collection('deals').where('influencerUid', '==', uid).get();
    const asBrand = brandId ? await db().collection('deals').where('brandId', '==', brandId).get() : null;

    const seen = new Set<string>();
    const deals: Array<Record<string, unknown>> = [];
    for (const doc of [...asInfluencer.docs, ...(asBrand?.docs ?? [])]) {
      if (seen.has(doc.id)) continue;
      seen.add(doc.id);
      deals.push({ id: doc.id, ...doc.data() });
    }
    res.json({ deals });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

dealsRouter.get('/:id', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    const doc = await db().collection('deals').doc(req.params.id).get();
    if (!doc.exists) return res.status(404).json({ message: 'Deal not found' });
    const d = doc.data()!;
    const brandId = await myBrandId(uid);
    if (d.influencerUid !== uid && d.brandId !== brandId) return res.status(403).json({ message: 'Not your deal' });
    res.json({ deal: { id: doc.id, ...d } });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

dealsRouter.patch('/:id', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    const ref = db().collection('deals').doc(req.params.id);
    const doc = await ref.get();
    if (!doc.exists) return res.status(404).json({ message: 'Deal not found' });

    const deal = doc.data() as { influencerUid: string; brandId: string; stage: DealStage; amountInr: number };
    const brandId = await myBrandId(uid);
    const actor = deal.influencerUid === uid ? 'influencer' : deal.brandId === brandId ? 'brand' : null;
    if (!actor) return res.status(403).json({ message: 'Not your deal' });

    const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    const next = req.body?.stage as DealStage | undefined;
    if (next !== undefined) {
      if (!canTransition(deal.stage, next, actor)) {
        return res.status(409).json({ message: `Cannot move ${deal.stage} -> ${next} as ${actor}` });
      }
      updates.stage = next;
    }
    if (req.body?.notes !== undefined) updates.notes = String(req.body.notes).slice(0, 2000);
    if (req.body?.amountInr !== undefined) {
      if (actor !== 'brand') return res.status(403).json({ message: 'Only the brand can change the amount' });
      const amount = Number(req.body.amountInr);
      if (!Number.isInteger(amount) || amount <= 0) return res.status(400).json({ message: 'amountInr must be a positive integer' });
      updates.amountInr = amount;
    }
    if (!next && req.body?.notes === undefined && req.body?.amountInr === undefined) {
      return res.status(400).json({ message: 'Nothing to update' });
    }

    await moveLedgerForStage(ref.id, deal.influencerUid, next, (updates.amountInr as number | undefined) ?? deal.amountInr);
    await ref.update(updates);
    const updated = await ref.get();
    res.json({ deal: { id: updated.id, ...updated.data() } });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

dealsRouter.post('/:id/deliverable', authMiddleware, requireRegistered, async (req: Request, res: Response) => {
  try {
    const uid = req.user!.id;
    const ref = db().collection('deals').doc(req.params.id);
    const doc = await ref.get();
    if (!doc.exists) return res.status(404).json({ message: 'Deal not found' });
    const deal = doc.data() as { influencerUid: string; stage: DealStage };
    if (deal.influencerUid !== uid) return res.status(403).json({ message: 'Only the assigned influencer can submit' });

    const url = typeof req.body?.url === 'string' ? req.body.url.trim().slice(0, 500) : '';
    if (!url) return res.status(400).json({ message: 'url is required' });
    if (!canTransition(deal.stage, 'submitted', 'influencer')) {
      return res.status(409).json({ message: `Cannot submit from ${deal.stage}` });
    }

    await ref.update({ stage: 'submitted', deliverableUrl: url, updatedAt: new Date().toISOString() });
    res.json({ deal: { id: ref.id, ...(await ref.get()).data() } });
  } catch {
    res.status(500).json({ message: 'Internal server error' });
  }
});

async function moveLedgerForStage(dealId: string, uid: string, next: DealStage | undefined, amountInr: number) {
  if (next !== 'submitted' && next !== 'approved' && next !== 'paid') return;

  const existing = await db().collection('ledger').where('dealId', '==', dealId).limit(1).get();

  if (next === 'submitted') {
    if (!existing.empty) return;
    await db().collection('ledger').doc(crypto.randomUUID()).set({
      uid,
      dealId,
      type: 'earning',
      amountInr,
      state: 'pending',
      createdAt: new Date().toISOString(),
    });
    return;
  }

  if (existing.empty) return;
  const state = next === 'approved' ? 'available' : 'paid';
  await existing.docs[0].ref.update({ state, updatedAt: new Date().toISOString() });
}
